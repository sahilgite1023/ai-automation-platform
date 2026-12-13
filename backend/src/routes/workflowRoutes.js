import express from 'express';
import { getExecutions } from '../controllers/executionController.js';
import {
  createWorkflow,
  getWorkflows,
  getWorkflowById,
  updateWorkflow,
  deleteWorkflow,
  runWorkflow,
  toggleWorkflowActive,
  duplicateWorkflow,
  validateWorkflow
} from '../controllers/workflowController.js';
import { protect } from '../middleware/authMiddleware.js';
import { executionRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

router.post('/', protect, createWorkflow);
router.get('/', protect, getWorkflows);
router.post('/validate', protect, validateWorkflow);
router.get('/:id', protect, getWorkflowById);
router.put('/:id', protect, updateWorkflow);
router.patch('/:id/toggle', protect, toggleWorkflowActive);
router.post('/:id/duplicate', protect, duplicateWorkflow);
router.post('/:id/validate', protect, validateWorkflow);
router.delete('/:id', protect, deleteWorkflow);

router.post('/:id/execute', protect, executionRateLimiter, runWorkflow);
router.get('/:id/executions', protect, getExecutions);

export default router;
