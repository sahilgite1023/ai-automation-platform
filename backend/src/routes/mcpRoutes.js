import express from 'express';
import {
  addMcpServer,
  connectMcp,
  disconnectMcp,
  getMcpServers,
  invokeMcpTool,
  removeMcpServer,
  updateMcpPermissions
} from '../controllers/mcpController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/servers', protect, getMcpServers);
router.post('/servers', protect, addMcpServer);
router.post('/servers/:id/connect', protect, connectMcp);
router.post('/servers/:id/disconnect', protect, disconnectMcp);
router.put('/servers/:id/permissions', protect, updateMcpPermissions);
router.post('/servers/:id/invoke', protect, invokeMcpTool);
router.delete('/servers/:id', protect, removeMcpServer);

export default router;
