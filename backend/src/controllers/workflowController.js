import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Workflow from '../models/Workflow.js';
import { dispatchWorkflowExecution } from '../services/queueService.js';
import { syncWorkflowSchedule, unregisterWorkflowSchedule, validateCronAndTimezone } from '../services/schedulerService.js';
import { analyzeWorkflowGraph, validateWorkflowNodes } from '../utils/workflowValidator.js';
import { AppError } from '../utils/errors.js';

const normalizeSchedulePayload = (schedule, nodes = []) => {
  const scheduleNode = nodes.find((n) => n.type === 'scheduleTrigger');
  const enabled = Boolean(schedule?.enabled ?? (scheduleNode ? true : false));
  const cronExpression = (schedule?.cronExpression ?? scheduleNode?.data?.cronExpression ?? '').trim();
  const timezone = (schedule?.timezone ?? scheduleNode?.data?.timezone ?? 'UTC').trim() || 'UTC';

  if (enabled && cronExpression) {
    const { nextRunAt } = validateCronAndTimezone(cronExpression, timezone);
    return { enabled, cronExpression, timezone, nextRunAt };
  }

  if (cronExpression) {
    validateCronAndTimezone(cronExpression, timezone);
  }

  return { enabled: false, cronExpression, timezone, nextRunAt: null };
};

export const createWorkflow = async (req, res, next) => {
  try {
    const { name, description = '', nodes = [], edges = [], tags = [], schedule } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Workflow name is required' });
    }

    if (typeof description !== 'string') {
      return res.status(400).json({ message: 'Invalid description' });
    }

    if (!Array.isArray(nodes) || !Array.isArray(edges)) {
      return res.status(400).json({ message: 'Nodes and edges must be arrays' });
    }

    // Validate nodes & tool permissions before saving
    validateWorkflowNodes(nodes);

    const normalizedSchedule = normalizeSchedulePayload(schedule, nodes);
    const hasWebhook = nodes.some((n) => n.type === 'webhookTrigger');

    const workflow = await Workflow.create({
      name: name.trim(),
      description: description.trim(),
      owner: req.user._id,
      nodes,
      edges,
      tags: Array.isArray(tags) ? tags.filter((t) => typeof t === 'string').slice(0, 10) : [],
      schedule: normalizedSchedule,
      webhookToken: hasWebhook ? crypto.randomBytes(24).toString('hex') : null
    });

    return res.status(201).json({
      message: 'Workflow created successfully',
      workflow
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid workflow data' });
    }
    return next(error);
  }
};

export const getWorkflows = async (req, res, next) => {
  try {
    const { search = '', status = 'all', page = 1, limit = 50 } = req.query;

    const filter = { owner: req.user._id };
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;

    if (typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } }
      ];
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);
    const skip = (safePage - 1) * safeLimit;

    const [workflows, total] = await Promise.all([
      Workflow.find(filter)
        .select('+webhookToken')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit),
      Workflow.countDocuments(filter)
    ]);

    return res.status(200).json({
      count: workflows.length,
      total,
      page: safePage,
      pages: Math.ceil(total / safeLimit),
      workflows
    });
  } catch (error) {
    return next(error);
  }
};

export const getWorkflowById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid workflow ID' });
    }

    const workflow = await Workflow.findOne({
      _id: id,
      owner: req.user._id
    }).select('+webhookToken');

    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    return res.status(200).json({ workflow });
  } catch (error) {
    return next(error);
  }
};

export const updateWorkflow = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description = '', nodes, edges, isActive, schedule, tags } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid workflow ID' });
    }

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Workflow name is required' });
    }

    if (typeof description !== 'string') {
      return res.status(400).json({ message: 'Invalid description' });
    }

    if (!Array.isArray(nodes) || !Array.isArray(edges)) {
      return res.status(400).json({ message: 'Nodes and edges must be arrays' });
    }

    // Enforce node & autonomousAgent tool permission validation BEFORE saving
    validateWorkflowNodes(nodes);

    const updateSet = {
      name: name.trim(),
      description: description.trim(),
      nodes,
      edges
    };

    if (typeof isActive === 'boolean') {
      updateSet.isActive = isActive;
    }

    if (Array.isArray(tags)) {
      updateSet.tags = tags.filter((t) => typeof t === 'string').slice(0, 10);
    }

    if (schedule !== undefined || nodes.some((n) => n.type === 'scheduleTrigger')) {
      updateSet.schedule = normalizeSchedulePayload(schedule, nodes);
    }

    const existing = await Workflow.findOne({ _id: id, owner: req.user._id }).select('+webhookToken');
    if (!existing) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    const hasWebhook = nodes.some((n) => n.type === 'webhookTrigger');
    if (hasWebhook && !existing.webhookToken) {
      updateSet.webhookToken = crypto.randomBytes(24).toString('hex');
    }

    const workflow = await Workflow.findOneAndUpdate(
      { _id: id, owner: req.user._id },
      { $set: updateSet },
      { returnDocument: 'after', runValidators: true }
    ).select('+webhookToken');

    await syncWorkflowSchedule(workflow).catch(() => {});

    return res.status(200).json({
      message: 'Workflow updated successfully',
      workflow
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid workflow data' });
    }
    return next(error);
  }
};

export const toggleWorkflowActive = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid workflow ID' });
    }

    const workflow = await Workflow.findOne({ _id: id, owner: req.user._id }).select('+webhookToken');
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    const nextActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : !workflow.isActive;
    workflow.isActive = nextActive;

    const hasWebhook = workflow.nodes.some((n) => n.type === 'webhookTrigger');
    if (hasWebhook && !workflow.webhookToken) {
      workflow.webhookToken = crypto.randomBytes(24).toString('hex');
    }

    await workflow.save();
    await syncWorkflowSchedule(workflow).catch(() => {});

    return res.status(200).json({
      message: `Workflow ${workflow.isActive ? 'activated' : 'deactivated'}`,
      workflow
    });
  } catch (error) {
    return next(error);
  }
};

export const duplicateWorkflow = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid workflow ID' });
    }

    const source = await Workflow.findOne({ _id: id, owner: req.user._id }).lean();
    if (!source) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    const copy = await Workflow.create({
      name: `${source.name} (Copy)`,
      description: source.description,
      owner: req.user._id,
      nodes: source.nodes,
      edges: source.edges,
      tags: source.tags || [],
      isActive: false,
      schedule: {
        enabled: false,
        cronExpression: source.schedule?.cronExpression || '',
        timezone: source.schedule?.timezone || 'UTC'
      }
    });

    return res.status(201).json({
      message: 'Workflow duplicated successfully',
      workflow: copy
    });
  } catch (error) {
    return next(error);
  }
};

export const validateWorkflow = async (req, res, next) => {
  try {
    const { nodes, edges } = req.body || {};
    if (Array.isArray(nodes) && Array.isArray(edges)) {
      return res.status(200).json(analyzeWorkflowGraph(nodes, edges));
    }

    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid workflow ID' });
    }

    const workflow = await Workflow.findOne({ _id: id, owner: req.user._id }).lean();
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    return res.status(200).json(analyzeWorkflowGraph(workflow.nodes, workflow.edges));
  } catch (error) {
    return next(error);
  }
};

export const deleteWorkflow = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid workflow ID' });
    }

    const workflow = await Workflow.findOneAndDelete({
      _id: id,
      owner: req.user._id
    });

    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    unregisterWorkflowSchedule(id);

    return res.status(200).json({
      message: 'Workflow deleted successfully'
    });
  } catch (error) {
    return next(error);
  }
};

export const runWorkflow = async (req, res) => {
  try {
    const { id } = req.params;
    const preferAsync = req.query.async === 'true' || req.body?.async === true;
    const triggerPayload = req.body?.payload ?? null;

    const dispatch = await dispatchWorkflowExecution({
      workflowId: id,
      userId: req.user._id,
      triggerType: 'manual',
      triggerPayload,
      preferAsync
    });

    if (dispatch.queued) {
      return res.status(202).json({
        message: 'Workflow execution queued',
        executionId: dispatch.execution._id,
        workflowId: id,
        jobId: dispatch.jobId,
        mode: dispatch.mode,
        status: dispatch.execution.status
      });
    }

    const execution = dispatch.execution;
    return res.status(200).json({
      message:
        execution.status === 'waiting_approval'
          ? 'Workflow paused awaiting human approval'
          : 'Workflow executed successfully',
      executionId: execution._id,
      workflowId: execution.workflow,
      status: execution.status,
      mode: dispatch.mode,
      duration: execution.duration,
      totalNodes: execution.results.length,
      progress: execution.progress,
      tokenUsage: execution.tokenUsage,
      approvalRequestId: execution.approvalRequest || null,
      pausedNodeId: execution.pausedNodeId || null,
      results: execution.results
    });
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        message: error.message,
        status: 'failed',
        ...(error.executionId ? { executionId: error.executionId } : {})
      });
    }

    console.error(error);
    return res.status(500).json({
      message: error.message || 'Workflow execution failed',
      status: 'failed',
      ...(error.executionId ? { executionId: error.executionId } : {})
    });
  }
};
