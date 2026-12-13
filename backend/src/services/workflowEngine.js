import { executeNode } from './nodeExecutor.js';
import {
  analyzeWorkflowGraph,
  TRIGGER_NODE_TYPES,
  validateWorkflowNodes
} from '../utils/workflowValidator.js';
import { ValidationError } from '../utils/errors.js';

export const getExecutionOrder = (nodes, edges) => {
  const adjacencyList = new Map();
  const indegree = new Map();

  for (const node of nodes) {
    adjacencyList.set(node.id, []);
    indegree.set(node.id, 0);
  }

  for (const edge of edges) {
    if (!adjacencyList.has(edge.source) || !adjacencyList.has(edge.target)) {
      throw new ValidationError('Invalid edge connection');
    }
    if (edge.source === edge.target) {
      throw new ValidationError('Workflow contains a circular dependency');
    }
    adjacencyList.get(edge.source).push(edge.target);
    indegree.set(edge.target, indegree.get(edge.target) + 1);
  }

  const queue = [];
  for (const [nodeId, degree] of indegree) {
    if (degree === 0) queue.push(nodeId);
  }

  const executionOrder = [];
  while (queue.length > 0) {
    const currentNode = queue.shift();
    executionOrder.push(currentNode);

    for (const nextNode of adjacencyList.get(currentNode)) {
      indegree.set(nextNode, indegree.get(nextNode) - 1);
      if (indegree.get(nextNode) === 0) {
        queue.push(nextNode);
      }
    }
  }

  if (executionOrder.length !== nodes.length) {
    throw new ValidationError('Workflow contains a circular dependency');
  }

  return executionOrder;
};

const validateForExecution = (nodes, edges) => {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new ValidationError('Workflow has no nodes');
  }

  // Validate all node configs & tool permissions up-front BEFORE any node runs
  validateWorkflowNodes(nodes);

  const nodeMap = new Map();
  const incoming = new Map();
  const outgoing = new Map();

  for (const node of nodes) {
    nodeMap.set(node.id, node);
    incoming.set(node.id, []);
    outgoing.set(node.id, []);
  }

  const executionOrder = getExecutionOrder(nodes, edges);

  for (const edge of edges) {
    incoming.get(edge.target).push(edge);
    outgoing.get(edge.source).push(edge);
  }

  const triggers = nodes.filter((node) => TRIGGER_NODE_TYPES.includes(node.type));
  if (triggers.length !== 1 || incoming.get(triggers[0].id).length !== 0) {
    throw new ValidationError('Workflow requires one root trigger');
  }

  for (const node of nodes) {
    if (!TRIGGER_NODE_TYPES.includes(node.type) && incoming.get(node.id).length === 0) {
      throw new ValidationError('Each non-trigger node requires at least one incoming edge');
    }

    const connections = outgoing.get(node.id);
    if (node.type === 'condition') {
      const handles = new Set();
      for (const edge of connections) {
        if (!['true', 'false'].includes(edge.sourceHandle) || handles.has(edge.sourceHandle)) {
          throw new ValidationError('Invalid condition branch');
        }
        handles.add(edge.sourceHandle);
      }
    } else if (connections.some((edge) => edge.sourceHandle != null && edge.sourceHandle !== 'default' && edge.sourceHandle !== 'output')) {
      throw new ValidationError('Invalid non-condition connections');
    }
  }

  return { nodeMap, incoming, outgoing, executionOrder };
};

const buildProgress = (totalNodes, results, currentNodeId = null) => {
  const completedNodes = results.filter((r) => r.status === 'success').length;
  const skippedNodes = results.filter((r) => r.status === 'skipped').length;
  const failedNodes = results.filter((r) => r.status === 'failed').length;
  const processed = completedNodes + skippedNodes + failedNodes;
  const percentage = totalNodes > 0 ? Math.round((processed / totalNodes) * 100) : 0;

  return {
    totalNodes,
    completedNodes,
    skippedNodes,
    failedNodes,
    percentage,
    currentNodeId
  };
};

const accumulateTokenUsage = (acc, output) => {
  const usage = output?.tokenUsage || output?.usage;
  if (!usage || typeof usage !== 'object') return;
  acc.inputTokens += Number(usage.inputTokens ?? usage.total_input_tokens ?? 0);
  acc.outputTokens += Number(usage.outputTokens ?? usage.total_output_tokens ?? 0);
  acc.thoughtTokens += Number(usage.thoughtTokens ?? usage.total_thought_tokens ?? 0);
  acc.toolUseTokens += Number(usage.toolUseTokens ?? usage.total_tool_use_tokens ?? 0);
  acc.totalTokens += Number(usage.totalTokens ?? usage.total_tokens ?? 0);
};

/**
 * Executes a workflow DAG supporting multiple branches, conditional handles,
 * skipped-node tracking, node-level timing & retries, cancellation, progress tracking,
 * and suspension/resumption for Human Approval.
 */
export const executeWorkflow = async (nodes, edges, options = {}) => {
  const { nodeMap, incoming, executionOrder } = validateForExecution(nodes, edges);

  const {
    detailed = false,
    resumeState = null,
    onProgress = null,
    shouldCancel = null,
    signal = null,
    ...nodeContext
  } = options;

  const results = resumeState?.results ? [...resumeState.results] : [];
  const executed = new Map(resumeState?.executedEntries || []);
  const tokenUsage = resumeState?.tokenUsage || {
    inputTokens: 0,
    outputTokens: 0,
    thoughtTokens: 0,
    toolUseTokens: 0,
    totalTokens: 0
  };

  for (const nodeId of executionOrder) {
    // Skip nodes already completed/handled when resuming from a pause
    if (resumeState && executed.has(nodeId)) {
      continue;
    }

    if (shouldCancel && (await shouldCancel())) {
      const now = new Date();
      results.push({
        nodeId,
        nodeName: nodeMap.get(nodeId)?.data?.label || nodeMap.get(nodeId)?.type,
        type: nodeMap.get(nodeId)?.type,
        status: 'cancelled',
        startedAt: now,
        finishedAt: now,
        duration: 0,
        output: null,
        error: 'Execution cancelled'
      });
      if (detailed) {
        return {
          status: 'cancelled',
          results,
          tokenUsage,
          progress: buildProgress(executionOrder.length, results, null)
        };
      }
      throw new Error('Workflow execution cancelled');
    }

    const node = nodeMap.get(nodeId);
    const parentEdges = incoming.get(nodeId);
    let input = null;

    if (parentEdges.length > 0) {
      const activeInputs = [];

      for (const parentEdge of parentEdges) {
        const parent = executed.get(parentEdge.source);
        if (!parent || parent.status !== 'success') {
          continue;
        }
        const parentNode = nodeMap.get(parentEdge.source);
        if (parentNode.type === 'condition') {
          const selectedBranch = String(parent.output.matched);
          if (parentEdge.sourceHandle !== selectedBranch) {
            continue;
          }
        }
        activeInputs.push({ parentId: parentEdge.source, value: parent.nextInput });
      }

      if (activeInputs.length === 0) {
        const skipTime = new Date();
        const skippedResult = {
          nodeId: node.id,
          nodeName: node.data?.label || node.type,
          type: node.type,
          status: 'skipped',
          startedAt: skipTime,
          finishedAt: skipTime,
          duration: 0,
          output: null
        };
        results.push(skippedResult);
        executed.set(nodeId, { status: 'skipped', output: null, nextInput: null });
        if (onProgress) {
          await onProgress(buildProgress(executionOrder.length, results, null));
        }
        continue;
      }

      if (activeInputs.length === 1) {
        input = activeInputs[0].value;
      } else {
        const branches = {};
        for (const item of activeInputs) {
          branches[item.parentId] = item.value;
        }
        input = {
          ...(typeof activeInputs[activeInputs.length - 1].value === 'object' &&
          activeInputs[activeInputs.length - 1].value !== null
            ? activeInputs[activeInputs.length - 1].value
            : {}),
          branches
        };
      }
    }

    if (onProgress) {
      await onProgress(buildProgress(executionOrder.length, results, node.id));
    }

    const nodeStart = Date.now();
    const startedAt = new Date(nodeStart);
    const maxRetries = Math.min(Math.max(Number(node.data?.retryCount || 0), 0), 3);
    const retryDelayMs = Math.min(Math.max(Number(node.data?.retryDelayMs || 500), 0), 5000);

    let output;
    let attempts = 0;

    while (true) {
      attempts += 1;
      try {
        output = await executeNode(node, input, { ...nodeContext, signal });
        break;
      } catch (error) {
        const isValidation = error instanceof ValidationError || error.statusCode === 400;
        if (isValidation || attempts > maxRetries) {
          const finishedAt = new Date();
          results.push({
            nodeId: node.id,
            nodeName: node.data?.label || node.type,
            type: node.type,
            status: 'failed',
            startedAt,
            finishedAt,
            duration: Date.now() - nodeStart,
            attempts,
            output: null,
            error: error.message
          });
          if (onProgress) {
            await onProgress(buildProgress(executionOrder.length, results, null));
          }
          error.partialResults = results;
          error.tokenUsage = tokenUsage;
          throw error;
        }
        if (retryDelayMs > 0) {
          await new Promise((r) => setTimeout(r, retryDelayMs));
        }
      }
    }

    // Handle Human Approval suspension
    if (output && output.__pauseForApproval) {
      const finishedAt = new Date();
      const { __pauseForApproval, ...cleanApprovalInfo } = output;

      results.push({
        nodeId: node.id,
        nodeName: node.data?.label || node.type,
        type: node.type,
        status: 'waiting_approval',
        startedAt,
        finishedAt,
        duration: Date.now() - nodeStart,
        attempts,
        output: cleanApprovalInfo
      });

      accumulateTokenUsage(tokenUsage, cleanApprovalInfo);

      if (detailed) {
        return {
          status: 'waiting_approval',
          pausedNodeId: node.id,
          approvalRequestData: cleanApprovalInfo,
          results,
          executedEntries: Array.from(executed.entries()),
          pausedInput: input,
          tokenUsage,
          progress: buildProgress(executionOrder.length, results, node.id)
        };
      }

      throw new ValidationError('Workflow paused waiting for human approval');
    }

    const finishedAt = new Date();
    accumulateTokenUsage(tokenUsage, output);

    const nodeResult = {
      nodeId: node.id,
      nodeName: node.data?.label || node.type,
      type: node.type,
      status: 'success',
      startedAt,
      finishedAt,
      duration: Date.now() - nodeStart,
      attempts,
      output
    };

    results.push(nodeResult);

    executed.set(nodeId, {
      status: 'success',
      output,
      nextInput: node.type === 'condition' ? input : output
    });

    if (onProgress) {
      await onProgress(buildProgress(executionOrder.length, results, null));
    }
  }

  if (detailed) {
    return {
      status: 'success',
      results,
      tokenUsage,
      progress: buildProgress(executionOrder.length, results, null)
    };
  }

  // Backward-compatible array return when detailed is false
  return results;
};

export { analyzeWorkflowGraph };
