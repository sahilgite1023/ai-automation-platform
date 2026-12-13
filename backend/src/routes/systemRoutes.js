import express from 'express';
import {
  getHealth,
  getIntegrationsStatus,
  getQueueJob,
  getQueueOverview,
  getToolCatalog,
  testIntegrationConnection,
  triggerWebhookWorkflow
} from '../controllers/systemController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/health', getHealth);
router.get('/tools', protect, getToolCatalog);
router.get('/integrations/status', protect, getIntegrationsStatus);
router.post('/integrations/test/:provider', protect, testIntegrationConnection);
router.get('/queue/status', protect, getQueueOverview);
router.get('/queue/jobs/:jobId', protect, getQueueJob);
router.post('/webhooks/:workflowId/:token', triggerWebhookWorkflow);

export default router;
