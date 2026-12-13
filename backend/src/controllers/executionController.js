import mongoose from 'mongoose';
import Execution from '../models/Execution.js';
import Workflow from '../models/Workflow.js';
import ApprovalRequest from '../models/ApprovalRequest.js';
import { dispatchWorkflowExecution } from '../services/queueService.js';

export const getExecutions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 50, status } = req.query;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid workflow ID' });
    }

    const workflow = await Workflow.findOne({ _id: id, owner: req.user._id });
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    const filter = { workflow: id, owner: req.user._id };
    if (status && ['queued', 'running', 'waiting_approval', 'success', 'failed', 'cancelled'].includes(status)) {
      filter.status = status;
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);

    const [executions, total] = await Promise.all([
      Execution.find(filter)
        .select('-results -nodeStates')
        .sort({ createdAt: -1, _id: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit),
      Execution.countDocuments(filter)
    ]);

    return res.status(200).json({
      count: executions.length,
      total,
      page: safePage,
      pages: Math.ceil(total / safeLimit),
      executions
    });
  } catch (error) {
    return next(error);
  }
};

export const listAllExecutions = async (req, res, next) => {
  try {
    const { page = 1, limit = 25, status, workflowId } = req.query;
    const filter = { owner: req.user._id };

    if (status && ['queued', 'running', 'waiting_approval', 'success', 'failed', 'cancelled'].includes(status)) {
      filter.status = status;
    }
    if (workflowId && mongoose.isObjectIdOrHexString(workflowId)) {
      filter.workflow = workflowId;
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);

    const [executions, total] = await Promise.all([
      Execution.find(filter)
        .populate('workflow', 'name')
        .select('-nodeStates')
        .sort({ createdAt: -1, _id: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit),
      Execution.countDocuments(filter)
    ]);

    return res.status(200).json({
      count: executions.length,
      total,
      page: safePage,
      pages: Math.ceil(total / safeLimit),
      executions
    });
  } catch (error) {
    return next(error);
  }
};

export const getDashboardStats = async (req, res, next) => {
  try {
    const ownerId = req.user._id;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalWorkflows,
      activeWorkflows,
      totalExecutions,
      successfulExecutions,
      failedExecutions,
      waitingApprovalExecutions,
      pendingApprovals,
      recentExecutions,
      dailyAgg
    ] = await Promise.all([
      Workflow.countDocuments({ owner: ownerId }),
      Workflow.countDocuments({ owner: ownerId, isActive: true }),
      Execution.countDocuments({ owner: ownerId }),
      Execution.countDocuments({ owner: ownerId, status: 'success' }),
      Execution.countDocuments({ owner: ownerId, status: 'failed' }),
      Execution.countDocuments({ owner: ownerId, status: 'waiting_approval' }),
      ApprovalRequest.countDocuments({ owner: ownerId, status: 'pending', expiresAt: { $gt: new Date() } }),
      Execution.find({ owner: ownerId })
        .populate('workflow', 'name')
        .select('-results -nodeStates')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Execution.aggregate([
        { $match: { owner: ownerId, createdAt: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            total: { $sum: 1 },
            success: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    const completedCount = successfulExecutions + failedExecutions;
    const successRate = completedCount > 0 ? Math.round((successfulExecutions / completedCount) * 100) : 0;

    return res.status(200).json({
      stats: {
        totalWorkflows,
        activeWorkflows,
        totalExecutions,
        successfulExecutions,
        failedExecutions,
        waitingApprovalExecutions,
        successRate,
        pendingApprovals
      },
      recentExecutions,
      dailyStats: dailyAgg.map((d) => ({
        date: d._id,
        total: d.total,
        success: d.success,
        failed: d.failed
      }))
    });
  } catch (error) {
    return next(error);
  }
};

export const getExecutionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid execution ID' });
    }

    const execution = await Execution.findOne({
      _id: id,
      owner: req.user._id
    }).populate('workflow', 'name description');

    if (!execution) {
      return res.status(404).json({ message: 'Execution not found' });
    }

    return res.status(200).json({ execution });
  } catch (error) {
    return next(error);
  }
};

export const cancelExecution = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid execution ID' });
    }

    const execution = await Execution.findOne({ _id: id, owner: req.user._id });
    if (!execution) {
      return res.status(404).json({ message: 'Execution not found' });
    }

    if (!['queued', 'running', 'waiting_approval'].includes(execution.status)) {
      return res.status(409).json({ message: `Cannot cancel execution in "${execution.status}" state` });
    }

    execution.cancelRequested = true;
    if (execution.status === 'queued' || execution.status === 'waiting_approval') {
      execution.status = 'cancelled';
      execution.finishedAt = new Date();
    }
    await execution.save();

    return res.status(200).json({
      message: 'Cancellation requested',
      execution
    });
  } catch (error) {
    return next(error);
  }
};

export const retryExecution = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: 'Invalid execution ID' });
    }

    const previous = await Execution.findOne({ _id: id, owner: req.user._id });
    if (!previous) {
      return res.status(404).json({ message: 'Execution not found' });
    }

    if (!['failed', 'cancelled'].includes(previous.status)) {
      return res.status(400).json({ message: 'Only failed or cancelled executions can be retried' });
    }

    const dispatch = await dispatchWorkflowExecution({
      workflowId: previous.workflow,
      userId: req.user._id,
      triggerType: 'manual',
      triggerPayload: previous.triggerPayload,
      preferAsync: false
    });

    return res.status(200).json({
      message: 'Workflow retried successfully',
      executionId: dispatch.execution._id,
      status: dispatch.execution.status,
      execution: dispatch.execution
    });
  } catch (error) {
    return next(error);
  }
};
