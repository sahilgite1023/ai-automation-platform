import {
  approveRequest,
  getApprovalById,
  listApprovals,
  rejectRequest
} from '../services/approvalService.js';

export const getApprovals = async (req, res, next) => {
  try {
    const { status, page, limit } = req.query;
    const data = await listApprovals({
      ownerId: req.user._id,
      status,
      page,
      limit
    });
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
};

export const getApprovalDetails = async (req, res, next) => {
  try {
    const approval = await getApprovalById({
      ownerId: req.user._id,
      approvalId: req.params.id
    });
    return res.status(200).json({ approval });
  } catch (error) {
    return next(error);
  }
};

export const approveAction = async (req, res, next) => {
  try {
    const { comment = '' } = req.body || {};
    const { approval, execution } = await approveRequest({
      ownerId: req.user._id,
      approvalId: req.params.id,
      comment,
      actorType: 'user'
    });

    return res.status(200).json({
      message:
        execution.status === 'failed'
          ? `Approval granted; resumed workflow failed: ${execution.error || 'Execution error'}`
          : 'Approval granted and workflow resumed',
      approval,
      execution: {
        _id: execution._id,
        status: execution.status,
        error: execution.error || null,
        duration: execution.duration,
        results: execution.results
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const rejectAction = async (req, res, next) => {
  try {
    const { comment = '' } = req.body || {};
    const { approval } = await rejectRequest({
      ownerId: req.user._id,
      approvalId: req.params.id,
      comment,
      actorType: 'user'
    });

    return res.status(200).json({
      message: 'Approval rejected and execution cancelled',
      approval
    });
  } catch (error) {
    return next(error);
  }
};
