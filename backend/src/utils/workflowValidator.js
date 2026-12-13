import { SUPPORTED_NODE_TYPES } from '../models/Workflow.js';
import { validateAllowedTools } from '../tools/toolRegistry.js';
import { ValidationError } from './errors.js';

export const AGENT_LIMITS = {
  MIN_ITERATIONS: 1,
  MAX_ITERATIONS: 10,
  DEFAULT_ITERATIONS: 5,
  MIN_TOOL_CALLS: 1,
  MAX_TOOL_CALLS: 25,
  DEFAULT_TOOL_CALLS: 10,
  MIN_TIMEOUT_MS: 2000,
  MAX_TIMEOUT_MS: 90000,
  DEFAULT_TIMEOUT_MS: 30000
};

export const TRIGGER_NODE_TYPES = ['manualTrigger', 'scheduleTrigger', 'webhookTrigger'];

export const CONDITION_OPERATORS = [
  'equals',
  'not_equals',
  'gt',
  'lt',
  'contains',
  'exists',
  'boolean'
];

/**
 * Validates node structure and security-sensitive node configurations (like autonomousAgent tools)
 * before saving or executing a workflow.
 */
export const validateWorkflowNodes = (nodes) => {
  if (!Array.isArray(nodes)) {
    throw new ValidationError('Nodes must be an array');
  }

  const seenIds = new Set();

  for (const node of nodes) {
    if (!node || typeof node !== 'object') {
      throw new ValidationError('Each node must be an object');
    }

    if (typeof node.id !== 'string' || !node.id.trim()) {
      throw new ValidationError('Each node requires a valid id');
    }

    if (seenIds.has(node.id)) {
      throw new ValidationError('Duplicate node ID');
    }
    seenIds.add(node.id);

    if (!SUPPORTED_NODE_TYPES.includes(node.type)) {
      throw new ValidationError(`Unsupported node type: ${node.type}`);
    }

    if (node.type === 'autonomousAgent') {
      const data = node.data || {};
      validateAllowedTools(data.allowedTools, {
        allowApprovalTools: Boolean(data.requireHumanApproval),
        allowSubworkflowTool: Boolean(data.allowSubworkflow)
      });

      if (data.maxIterations !== undefined) {
        const val = Number(data.maxIterations);
        if (!Number.isInteger(val) || val < AGENT_LIMITS.MIN_ITERATIONS || val > AGENT_LIMITS.MAX_ITERATIONS) {
          throw new ValidationError(
            `Agent maxIterations must be an integer between ${AGENT_LIMITS.MIN_ITERATIONS} and ${AGENT_LIMITS.MAX_ITERATIONS}`
          );
        }
      }

      if (data.maxToolCalls !== undefined) {
        const val = Number(data.maxToolCalls);
        if (!Number.isInteger(val) || val < AGENT_LIMITS.MIN_TOOL_CALLS || val > AGENT_LIMITS.MAX_TOOL_CALLS) {
          throw new ValidationError(
            `Agent maxToolCalls must be an integer between ${AGENT_LIMITS.MIN_TOOL_CALLS} and ${AGENT_LIMITS.MAX_TOOL_CALLS}`
          );
        }
      }

      if (data.timeoutMs !== undefined) {
        const val = Number(data.timeoutMs);
        if (!Number.isFinite(val) || val < AGENT_LIMITS.MIN_TIMEOUT_MS || val > AGENT_LIMITS.MAX_TIMEOUT_MS) {
          throw new ValidationError(
            `Agent timeoutMs must be between ${AGENT_LIMITS.MIN_TIMEOUT_MS} and ${AGENT_LIMITS.MAX_TIMEOUT_MS}`
          );
        }
      }
    }

    if (node.type === 'delay') {
      const delayMs = node.data?.delayMs;
      if (delayMs !== undefined) {
        const val = Number(delayMs);
        if (!Number.isFinite(val) || val < 0 || val > 60000) {
          throw new ValidationError('Delay duration must be between 0 and 60000 ms');
        }
      }
    }
  }

  return true;
};

/**
 * Validates edge structure and detects circular dependencies without throwing when validating drafts;
 * returns { valid, errors, executionOrder }.
 */
export const analyzeWorkflowGraph = (nodes, edges) => {
  const errors = [];

  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    return { valid: false, errors: ['Nodes and edges must be arrays'], executionOrder: [] };
  }

  if (nodes.length === 0) {
    return { valid: false, errors: ['Workflow has no nodes'], executionOrder: [] };
  }

  try {
    validateWorkflowNodes(nodes);
  } catch (err) {
    errors.push(err.message);
  }

  const nodeMap = new Map();
  const adjacencyList = new Map();
  const indegree = new Map();
  const incoming = new Map();
  const outgoing = new Map();

  for (const node of nodes) {
    if (node?.id) {
      nodeMap.set(node.id, node);
      adjacencyList.set(node.id, []);
      indegree.set(node.id, 0);
      incoming.set(node.id, []);
      outgoing.set(node.id, []);
    }
  }

  for (const edge of edges) {
    if (!edge || !adjacencyList.has(edge.source) || !adjacencyList.has(edge.target)) {
      errors.push('Invalid edge connection');
      continue;
    }
    if (edge.source === edge.target) {
      errors.push('Workflow contains a self-loop edge');
      continue;
    }
    adjacencyList.get(edge.source).push(edge.target);
    indegree.set(edge.target, indegree.get(edge.target) + 1);
    incoming.get(edge.target).push(edge);
    outgoing.get(edge.source).push(edge);
  }

  const queue = [];
  for (const [nodeId, degree] of indegree) {
    if (degree === 0) queue.push(nodeId);
  }

  const executionOrder = [];
  while (queue.length > 0) {
    const current = queue.shift();
    executionOrder.push(current);
    for (const next of adjacencyList.get(current)) {
      indegree.set(next, indegree.get(next) - 1);
      if (indegree.get(next) === 0) queue.push(next);
    }
  }

  if (executionOrder.length !== nodeMap.size) {
    errors.push('Workflow contains a circular dependency');
  }

  const triggers = nodes.filter((n) => TRIGGER_NODE_TYPES.includes(n.type));
  if (triggers.length !== 1) {
    errors.push('Workflow requires exactly one root trigger node');
  } else if (incoming.get(triggers[0].id)?.length !== 0) {
    errors.push('Trigger node cannot have incoming edges');
  }

  for (const node of nodes) {
    if (!TRIGGER_NODE_TYPES.includes(node.type) && (incoming.get(node.id)?.length || 0) === 0) {
      errors.push(`Node "${node.id}" has no incoming connection`);
    }

    if (node.type === 'condition') {
      const handles = new Set();
      for (const edge of outgoing.get(node.id) || []) {
        if (!['true', 'false'].includes(edge.sourceHandle) || handles.has(edge.sourceHandle)) {
          errors.push(`Invalid condition branch on node "${node.id}"`);
        }
        handles.add(edge.sourceHandle);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    executionOrder
  };
};
