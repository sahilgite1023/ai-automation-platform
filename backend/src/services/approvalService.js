import mongoose from 'mongoose';
import ApprovalRequest from '../models/ApprovalRequest.js';
import Execution from '../models/Execution.js';
import { resumeSuspendedExecution } from './executionService.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';

export const listApprovals = async ({ ownerId, status = null, page = 1, limit = 20 }) => {
  // Automatically mark expired pending approvals before returning list
  await ApprovalRequest.updateMany(
    { owner: ownerId, status: 'pending', expiresAt: { $lte: new Date() } },
    {
      $set: { status: 'expired' },
      $push: {
        auditLog: {
          action: 'expired',
          actorType: 'system',
          comment: 'Approval request expired before decision',
          timestamp: new Date()
        }
      }
    }
  ).catch(() => {});

  const filter = { owner: ownerId };
  if (status && ['pending', 'approved', 'rejected', 'expired', 'executed'].includes(status)) {
    filter.status = status;
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [approvals, total] = await Promise.all([
    ApprovalRequest.find(filter)
      .populate('workflow', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    ApprovalRequest.countDocuments(filter)
  ]);

  return {
    approvals,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit)
    }
  };
};

export const getApprovalById = async ({ ownerId, approvalId }) => {
  if (!mongoose.isObjectIdOrHexString(approvalId)) {
    throw new ValidationError('Invalid approval ID');
  }

  const approval = await ApprovalRequest.findOne({
    _id: approvalId,
    owner: ownerId
  }).populate('workflow', 'name description');

  if (!approval) {
    throw new NotFoundError('Approval request not found');
  }

  if (approval.status === 'pending' && approval.expiresAt <= new Date()) {
    approval.status = 'expired';
    approval.auditLog.push({
      action: 'expired',
      actorType: 'system',
      comment: 'Approval request expired'
    });
    await approval.save();
  }

  return approval;
};

/**
 * Atomically approves a pending request (preventing duplicate execution & AI self-approval)
 * and resumes the suspended workflow.
 */
export const approveRequest = async ({ ownerId, approvalId, comment = '', actorType = 'user' }) => {
  if (actorType !== 'user') {
    throw new ValidationError('Only an authenticated human user may approve requests');
  }

  if (!mongoose.isObjectIdOrHexString(approvalId)) {
    throw new ValidationError('Invalid approval ID');
  }

  const now = new Date();

  // Atomic state transition: only a pending, unexpired request owned by this user can transition
  const approval = await ApprovalRequest.findOneAndUpdate(
    {
      _id: approvalId,
      owner: ownerId,
      status: 'pending',
      expiresAt: { $gt: now }
    },
    {
      $set: {
        status: 'approved',
        decidedBy: ownerId,
        decidedAt: now,
        decisionComment: String(comment || '').slice(0, 500)
      },
      $push: {
        auditLog: {
          action: 'approved',
          actorType: 'user',
          actorId: ownerId,
          comment: String(comment || 'Approved by owner').slice(0, 500),
          timestamp: now
        }
      }
    },
    { new: true }
  );

  if (!approval) {
    const existing = await ApprovalRequest.findOne({ _id: approvalId, owner: ownerId });
    if (!existing) {
      throw new NotFoundError('Approval request not found');
    }
    if (existing.status === 'pending' && existing.expiresAt <= now) {
      existing.status = 'expired';
      existing.auditLog.push({
        action: 'expired',
        actorType: 'system',
        comment: 'Approval expired prior to decision'
      });
      await existing.save();
      throw new ValidationError('Approval request has expired');
    }
    throw new ConflictError(`Approval request has already been ${existing.status}`);
  }

  try {
    const { execution, approvedActionResult, resumptionError } = await resumeSuspendedExecution({
      approval,
      userId: ownerId
    });

    approval.status = 'executed';
    approval.executionResult = {
      executionId: execution._id,
      status: execution.status,
      error: resumptionError || null,
      approvedActionResult
    };
    approval.auditLog.push({
      action: execution.status === 'failed' ? 'failed' : 'resumed',
      actorType: 'system',
      comment:
        execution.status === 'failed'
          ? `Workflow execution ${execution._id} resumed and failed: ${resumptionError}`
          : `Workflow execution ${execution._id} resumed (${execution.status})`
    });
    await approval.save();

    return { approval, execution };
  } catch (error) {
    approval.auditLog.push({
      action: 'failed',
      actorType: 'system',
      comment: error.message || 'Execution resumption failed'
    });
    await approval.save();
    throw error;
  }
};

/**
 * Atomically rejects a pending request and cancels the suspended workflow execution.
 */
export const rejectRequest = async ({ ownerId, approvalId, comment = '', actorType = 'user' }) => {
  if (actorType !== 'user') {
    throw new ValidationError('Only an authenticated human user may reject requests');
  }

  if (!mongoose.isObjectIdOrHexString(approvalId)) {
    throw new ValidationError('Invalid approval ID');
  }

  const now = new Date();
  const approval = await ApprovalRequest.findOneAndUpdate(
    {
      _id: approvalId,
      owner: ownerId,
      status: 'pending'
    },
    {
      $set: {
        status: 'rejected',
        decidedBy: ownerId,
        decidedAt: now,
        decisionComment: String(comment || '').slice(0, 500)
      },
      $push: {
        auditLog: {
          action: 'rejected',
          actorType: 'user',
          actorId: ownerId,
          comment: String(comment || 'Rejected by owner').slice(0, 500),
          timestamp: now
        }
      }
    },
    { new: true }
  );

  if (!approval) {
    const existing = await ApprovalRequest.findOne({ _id: approvalId, owner: ownerId });
    if (!existing) {
      throw new NotFoundError('Approval request not found');
    }
    throw new ConflictError(`Approval request has already been ${existing.status}`);
  }

  await Execution.updateOne(
    { _id: approval.execution, owner: ownerId, status: 'waiting_approval' },
    {
      $set: {
        status: 'cancelled',
        error: `Rejected by human approver${comment ? `: ${comment}` : ''}`,
        finishedAt: now,
        nodeStates: null
      }
    }
  );

  return { approval };
};
