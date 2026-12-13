import express from 'express';
import {
  approveAction,
  getApprovalDetails,
  getApprovals,
  rejectAction
} from '../controllers/approvalController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getApprovals);
router.get('/:id', protect, getApprovalDetails);
router.post('/:id/approve', protect, approveAction);
router.post('/:id/reject', protect, rejectAction);

export default router;
