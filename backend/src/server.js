import dotenv from 'dotenv';
import connectDB from './config/db.js';
import { createApp } from './app.js';
import { initQueueSystem, shutdownQueueSystem } from './services/queueService.js';
import { initScheduler, stopAllSchedules } from './services/schedulerService.js';

dotenv.config();

const app = createApp();
const PORT = process.env.PORT || 5000;

let server;

const startServer = async () => {
  await connectDB();
  await initQueueSystem();
  await initScheduler();

  server = app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
};

const gracefulShutdown = async () => {
  stopAllSchedules();
  await shutdownQueueSystem();
  if (server) {
    server.close(() => process.exit(0));
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

startServer();
