import mongoose from 'mongoose';
import Workflow from '../models/Workflow.js';
import Execution from '../models/Execution.js';
import ApprovalRequest from '../models/ApprovalRequest.js';
import { executeWorkflow } from './workflowEngine.js';
import { resolveDecryptedCredential } from './credentialService.js';
import { executeMcpTool } from './mcpService.js';
import { sendTelegramMessage } from './telegramService.js';
import { setSubworkflowRunner } from '../tools/toolRegistry.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';

const buildTelegramPermissionCheck = async (workflow, userId) => {
  const hasTelegramNode = workflow.nodes.some((node) => node.type === 'telegram');
  if (!hasTelegramNode) return { allowSharedTelegram: false };

  // Check if user has their own Telegram credential stored
  const userTelegramCred = await resolveDecryptedCredential({
    ownerId: userId,
    provider: 'telegram'
  }).catch(() => null);

  if (userTelegramCred) {
    return { allowSharedTelegram: false };
  }

  // Fallback to shared env Telegram bot ONLY for the designated TELEGRAM_ALLOWED_USER_ID
  if (
    process.env.TELEGRAM_ALLOWED_USER_ID &&
    userId.toString() === process.env.TELEGRAM_ALLOWED_USER_ID
  ) {
    return { allowSharedTelegram: true };
  }

  throw new ForbiddenError('You are not authorized to execute Telegram nodes without a configured Telegram credential');
};

/**
 * Executes a workflow by ID (or existing Execution record), handling:
 * - Pre-flight authorization & validation
 * - Progress persistence
 * - Cancellation checks
 * - Human Approval suspension
 */
export const runWorkflowExecution = async ({
  workflowId,
  userId,
  triggerType = 'manual',
  triggerPayload = null,
  executionId = null,
  executionMode = 'sync',
  jobId = null,
  recursionDepth = 0,
  aiClient = null
}) => {
  if (!mongoose.isObjectIdOrHexString(workflowId)) {
    throw new ValidationError('Invalid workflow ID');
  }

  const workflow = await Workflow.findOne({
    _id: workflowId,
    owner: userId
  });

  if (!workflow) {
    throw new NotFoundError('Workflow not found');
  }

  if (!workflow.nodes || workflow.nodes.length === 0) {
    throw new ValidationError('Workflow has no nodes');
  }

  const { allowSharedTelegram } = await buildTelegramPermissionCheck(workflow, userId);

  let execution;
  if (executionId) {
    execution = await Execution.findOne({ _id: executionId, owner: userId });
    if (!execution) {
      throw new NotFoundError('Execution not found');
    }
    execution.status = 'running';
    execution.startedAt = execution.startedAt || new Date();
    if (jobId) execution.jobId = jobId;
    await execution.save();
  } else {
    execution = await Execution.create({
      workflow: workflow._id,
      owner: userId,
      status: 'running',
      triggerType,
      triggerPayload,
      executionMode,
      jobId,
      progress: {
        totalNodes: workflow.nodes.length,
        completedNodes: 0,
        skippedNodes: 0,
        failedNodes: 0,
        percentage: 0,
        currentNodeId: null
      }
    });
  }

  const startTime = Date.now();
  const controller = new AbortController();

  const shouldCancel = async () => {
    const latest = await Execution.findById(execution._id).select('cancelRequested status').lean();
    if (latest?.cancelRequested || latest?.status === 'cancelled') {
      controller.abort();
      return true;
    }
    return false;
  };

  const onProgress = async (progress) => {
    await Execution.updateOne({ _id: execution._id }, { $set: { progress } }).catch(() => {});
  };

  const resolveCredential = async (provider, credentialId) => {
    return resolveDecryptedCredential({
      ownerId: userId,
      provider,
      credentialId: credentialId || null
    });
  };

  let engineOutcome;
  try {
    engineOutcome = await executeWorkflow(workflow.nodes, workflow.edges, {
      detailed: true,
      triggerPayload,
      ownerId: userId,
      workflowId: workflow._id,
      executionId: execution._id,
      recursionDepth,
      allowSharedTelegram,
      resolveCredential,
      executeMcpTool,
      onProgress,
      shouldCancel,
      signal: controller.signal,
      aiClient
    });
  } catch (error) {
    execution.status = error.message === 'Workflow execution cancelled' ? 'cancelled' : 'failed';
    execution.error = error.statusCode && error.statusCode < 500
      ? error.message
      : error.message || 'Workflow execution failed';
    if (Array.isArray(error.partialResults)) {
      execution.results = error.partialResults;
    }
    if (error.tokenUsage) {
      execution.tokenUsage = error.tokenUsage;
    }
    execution.duration = Date.now() - startTime;
    execution.finishedAt = new Date();
    await execution.save();

    error.executionId = execution._id;
    throw error;
  }

  if (engineOutcome.status === 'cancelled') {
    execution.status = 'cancelled';
    execution.results = engineOutcome.results;
    execution.progress = engineOutcome.progress;
    execution.tokenUsage = engineOutcome.tokenUsage;
    execution.duration = Date.now() - startTime;
    execution.finishedAt = new Date();
    await execution.save();
    return execution;
  }

  if (engineOutcome.status === 'waiting_approval') {
    const info = engineOutcome.approvalRequestData;
    const expiresAt = new Date(Date.now() + (info.expiresInMinutes || 60) * 60 * 1000);

    const approval = await ApprovalRequest.create({
      owner: userId,
      workflow: workflow._id,
      execution: execution._id,
      nodeId: engineOutcome.pausedNodeId,
      title: info.title || 'Approval Required',
      description: info.description || '',
      actionType: info.actionType || 'workflow_step',
      requestedBy: info.requestedBy || 'workflow_node',
      payload: info.payload || {},
      status: 'pending',
      expiresAt,
      auditLog: [
        {
          action: 'created',
          actorType: info.requestedBy === 'autonomous_agent' ? 'workflow' : 'system',
          comment: `Suspended at node "${engineOutcome.pausedNodeId}" awaiting human decision`
        }
      ]
    });

    execution.status = 'waiting_approval';
    execution.results = engineOutcome.results;
    execution.progress = engineOutcome.progress;
    execution.tokenUsage = engineOutcome.tokenUsage;
    execution.pausedNodeId = engineOutcome.pausedNodeId;
    execution.approvalRequest = approval._id;
    execution.nodeStates = {
      executedEntries: engineOutcome.executedEntries,
      pausedInput: engineOutcome.pausedInput
    };
    execution.duration = Date.now() - startTime;
    await execution.save();

    return execution;
  }

  execution.status = 'success';
  execution.results = engineOutcome.results;
  execution.progress = engineOutcome.progress;
  execution.tokenUsage = engineOutcome.tokenUsage;
  execution.duration = Date.now() - startTime;
  execution.finishedAt = new Date();
  await execution.save();

  return execution;
};

/**
 * Resumes a suspended execution after a human explicitly approves the pending ApprovalRequest.
 */
export const resumeSuspendedExecution = async ({ approval, userId, aiClient = null }) => {
  const execution = await Execution.findOne({
    _id: approval.execution,
    owner: userId
  }).select('+nodeStates');

  if (!execution) {
    throw new NotFoundError('Associated execution not found');
  }

  if (execution.status !== 'waiting_approval') {
    throw new ValidationError('Execution is not awaiting approval');
  }

  const workflow = await Workflow.findOne({
    _id: execution.workflow,
    owner: userId
  });

  if (!workflow) {
    throw new NotFoundError('Associated workflow not found');
  }

  const { allowSharedTelegram } = await buildTelegramPermissionCheck(workflow, userId);

  const resolveCredential = async (provider, credentialId) => {
    return resolveDecryptedCredential({
      ownerId: userId,
      provider,
      credentialId: credentialId || null
    });
  };

  // If the approval came from an autonomousAgent proposing prepare_telegram_message,
  // execute the approved Telegram action now (never before approval!).
  let approvedActionResult = null;
  if (
    approval.requestedBy === 'autonomous_agent' &&
    approval.actionType === 'prepare_telegram_message'
  ) {
    const proposedMessage =
      approval.payload?.proposal?.message || approval.payload?.arguments?.message;
    if (proposedMessage) {
      const telegramCreds = await resolveCredential('telegram', null);
      if (!telegramCreds?.botToken && !allowSharedTelegram) {
        throw new ValidationError('No authorized Telegram credential available to execute approved message');
      }
      approvedActionResult = await sendTelegramMessage(proposedMessage, telegramCreds || {});
    }
  }

  const pausedNodeId = execution.pausedNodeId;
  const savedExecuted = execution.nodeStates?.executedEntries || [];
  const pausedInput = execution.nodeStates?.pausedInput ?? null;

  // Replace the waiting_approval entry for pausedNodeId with approved success entry
  const updatedResults = (execution.results || []).map((r) => {
    if (r.nodeId === pausedNodeId && r.status === 'waiting_approval') {
      return {
        ...r,
        status: 'success',
        finishedAt: new Date(),
        output: {
          approved: true,
          approvalId: approval._id,
          decidedBy: userId,
          decidedAt: approval.decidedAt,
          comment: approval.decisionComment || '',
          approvedActionResult,
          payload: pausedInput
        }
      };
    }
    return r;
  });

  const executedEntries = [
    ...savedExecuted.filter(([id]) => id !== pausedNodeId),
    [
      pausedNodeId,
      {
        status: 'success',
        output: {
          approved: true,
          approvalId: approval._id,
          approvedActionResult
        },
        nextInput: approvedActionResult || pausedInput || { approved: true, approvalId: approval._id }
      }
    ]
  ];

  execution.status = 'running';
  execution.pausedNodeId = null;
  await execution.save();

  const resumeStart = Date.now();

  try {
    const outcome = await executeWorkflow(workflow.nodes, workflow.edges, {
      detailed: true,
      ownerId: userId,
      workflowId: workflow._id,
      executionId: execution._id,
      allowSharedTelegram,
      resolveCredential,
      executeMcpTool,
      aiClient,
      resumeState: {
        results: updatedResults,
        executedEntries,
        tokenUsage: execution.tokenUsage
      }
    });

    if (outcome.status === 'waiting_approval') {
      const info = outcome.approvalRequestData;
      const nextApproval = await ApprovalRequest.create({
        owner: userId,
        workflow: workflow._id,
        execution: execution._id,
        nodeId: outcome.pausedNodeId,
        title: info.title || 'Approval Required',
        description: info.description || '',
        actionType: info.actionType || 'workflow_step',
        requestedBy: info.requestedBy || 'workflow_node',
        payload: info.payload || {},
        status: 'pending',
        expiresAt: new Date(Date.now() + (info.expiresInMinutes || 60) * 60 * 1000),
        auditLog: [{ action: 'created', actorType: 'workflow', comment: 'Suspended at subsequent approval node' }]
      });

      execution.status = 'waiting_approval';
      execution.results = outcome.results;
      execution.progress = outcome.progress;
      execution.tokenUsage = outcome.tokenUsage;
      execution.pausedNodeId = outcome.pausedNodeId;
      execution.approvalRequest = nextApproval._id;
      execution.nodeStates = {
        executedEntries: outcome.executedEntries,
        pausedInput: outcome.pausedInput
      };
      execution.duration += Date.now() - resumeStart;
      await execution.save();
      return { execution, approvedActionResult };
    }

    execution.status = outcome.status === 'cancelled' ? 'cancelled' : 'success';
    execution.results = outcome.results;
    execution.progress = outcome.progress;
    execution.tokenUsage = outcome.tokenUsage;
    execution.nodeStates = null;
    execution.duration += Date.now() - resumeStart;
    execution.finishedAt = new Date();
    await execution.save();

    return { execution, approvedActionResult, resumptionError: null };
  } catch (error) {
    execution.status = 'failed';
    execution.error = error.message || 'Workflow resumption failed';
    if (Array.isArray(error.partialResults)) {
      execution.results = error.partialResults;
    }
    if (error.tokenUsage) {
      execution.tokenUsage = error.tokenUsage;
    }
    execution.nodeStates = null;
    execution.finishedAt = new Date();
    execution.duration += Date.now() - resumeStart;
    await execution.save();
    return {
      execution,
      approvedActionResult,
      resumptionError: execution.error
    };
  }
};

// Register sub-workflow runner for the `execute_workflow` tool with recursion cap
setSubworkflowRunner(async ({ workflowId, userId, recursionDepth, maxRecursionDepth }) => {
  if (recursionDepth > maxRecursionDepth) {
    throw new ValidationError('Sub-workflow recursion limit exceeded');
  }
  const exec = await runWorkflowExecution({
    workflowId,
    userId,
    triggerType: 'subworkflow',
    recursionDepth
  });
  return {
    executionId: exec._id,
    status: exec.status,
    duration: exec.duration,
    results: exec.results
  };
});
