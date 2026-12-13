import express from 'express';
import {
  cancelExecution,
  getDashboardStats,
  getExecutionById,
  listAllExecutions,
  retryExecution
} from '../controllers/executionController.js';
import { protect } from '../middleware/authMiddleware.js';
import { executionRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

router.get('/', protect, listAllExecutions);
router.get('/stats', protect, getDashboardStats);
router.get('/:id', protect, getExecutionById);
router.post('/:id/cancel', protect, cancelExecution);
router.post('/:id/retry', protect, executionRateLimiter, retryExecution);

export default router;
