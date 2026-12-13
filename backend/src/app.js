import express from 'express';
import authRoutes from './routes/authRoutes.js';
import workflowRoutes from './routes/workflowRoutes.js';
import executionRoutes from './routes/executionRoutes.js';
import approvalRoutes from './routes/approvalRoutes.js';
import credentialRoutes from './routes/credentialRoutes.js';
import mcpRoutes from './routes/mcpRoutes.js';
import systemRoutes from './routes/systemRoutes.js';
import {
  apiRateLimiter,
  createCorsMiddleware,
  createHelmetMiddleware
} from './middleware/securityMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);
  app.use(createHelmetMiddleware());
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  app.use('/api/auth', authRoutes);
  app.use('/api/workflows', workflowRoutes);
  app.use('/api/executions', executionRoutes);
  app.use('/api/approvals', approvalRoutes);
  app.use('/api/credentials', credentialRoutes);
  app.use('/api/mcp', mcpRoutes);
  app.use('/api', systemRoutes);

  app.get('/', (req, res) => {
    res.status(200).json({
      message: 'AI Automation Platform API is running'
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

export default createApp;
