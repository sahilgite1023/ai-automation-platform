import IORedis from 'ioredis';
import { Queue, Worker } from 'bullmq';
import Execution from '../models/Execution.js';
import { runWorkflowExecution } from './executionService.js';

const QUEUE_NAME = 'workflow-executions';

let redisConnection = null;
let executionQueue = null;
let executionWorker = null;
let redisAvailable = false;

export const isRedisQueueReady = () => redisAvailable && Boolean(executionQueue);

export const getQueueStatus = async () => {
  if (!isRedisQueueReady()) {
    return {
      mode: 'sync_fallback',
      redisConnected: false,
      queueName: QUEUE_NAME,
      counts: null
    };
  }

  try {
    const counts = await executionQueue.getJobCounts(
      'waiting',
      'active',
      'completed',
      'failed',
      'delayed'
    );
    return {
      mode: 'bullmq_redis',
      redisConnected: true,
      queueName: QUEUE_NAME,
      counts
    };
  } catch {
    return {
      mode: 'sync_fallback',
      redisConnected: false,
      queueName: QUEUE_NAME,
      counts: null
    };
  }
};

/**
 * Initializes BullMQ + Redis connection if REDIS_URL / REDIS_HOST is configured and reachable.
 * Gracefully degrades to synchronous development mode if Redis is unavailable.
 */
export const initQueueSystem = async () => {
  if (process.env.DISABLE_REDIS === 'true') {
    redisAvailable = false;
    return false;
  }

  const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

  try {
    const conn = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      connectTimeout: 2500,
      lazyConnect: true,
      retryStrategy: () => null
    });

    conn.on('error', () => {
      redisAvailable = false;
    });

    await conn.connect();
    await conn.ping();

    redisConnection = conn;
    executionQueue = new Queue(QUEUE_NAME, {
      connection: redisConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000
        },
        removeOnComplete: 100,
        removeOnFail: 200
      }
    });

    executionWorker = new Worker(
      QUEUE_NAME,
      async (job) => {
        const { workflowId, userId, triggerType, triggerPayload, executionId } = job.data;
        const execution = await runWorkflowExecution({
          workflowId,
          userId,
          triggerType,
          triggerPayload,
          executionId,
          executionMode: 'queue',
          jobId: String(job.id)
        });
        return {
          executionId: execution._id.toString(),
          status: execution.status
        };
      },
      {
        connection: redisConnection,
        concurrency: Number(process.env.BULLMQ_CONCURRENCY || 4)
      }
    );

    executionWorker.on('failed', (job, err) => {
      console.error(`[BullMQ] Job ${job?.id} failed:`, err?.message);
    });

    redisAvailable = true;
    console.log('[Queue] BullMQ connected to Redis');
    return true;
  } catch {
    redisAvailable = false;
    if (redisConnection) {
      await redisConnection.quit().catch(() => {});
      redisConnection = null;
    }
    executionQueue = null;
    executionWorker = null;
    console.log('[Queue] Redis unavailable — running in synchronous development fallback mode');
    return false;
  }
};

/**
 * Enqueues a workflow execution via BullMQ when Redis is available,
 * or executes synchronously in development fallback mode.
 * Prevents duplicate active execution of the same workflow when deduplicationKey is provided.
 */
export const dispatchWorkflowExecution = async ({
  workflowId,
  userId,
  triggerType = 'manual',
  triggerPayload = null,
  preferAsync = false,
  deduplicationKey = null
}) => {
  if (isRedisQueueReady() && preferAsync) {
    const execution = await Execution.create({
      workflow: workflowId,
      owner: userId,
      status: 'queued',
      triggerType,
      triggerPayload,
      executionMode: 'queue'
    });

    const jobOptions = {
      jobId: deduplicationKey || `exec-${execution._id.toString()}`
    };

    const job = await executionQueue.add(
      'run-workflow',
      {
        workflowId: workflowId.toString(),
        userId: userId.toString(),
        triggerType,
        triggerPayload,
        executionId: execution._id.toString()
      },
      jobOptions
    );

    execution.jobId = String(job.id);
    await execution.save();

    return {
      mode: 'queue',
      queued: true,
      jobId: String(job.id),
      execution
    };
  }

  // Synchronous fallback mode
  const execution = await runWorkflowExecution({
    workflowId,
    userId,
    triggerType,
    triggerPayload,
    executionMode: 'sync'
  });

  return {
    mode: 'sync',
    queued: false,
    jobId: null,
    execution
  };
};

export const getQueueJobStatus = async (jobId) => {
  if (!isRedisQueueReady()) {
    return { available: false, mode: 'sync_fallback' };
  }
  const job = await executionQueue.getJob(jobId);
  if (!job) return null;
  const state = await job.getState();
  return {
    id: String(job.id),
    name: job.name,
    state,
    attemptsMade: job.attemptsMade,
    failedReason: job.failedReason || null,
    returnvalue: job.returnvalue || null,
    timestamp: job.timestamp,
    finishedOn: job.finishedOn || null
  };
};

export const listFailedQueueJobs = async () => {
  if (!isRedisQueueReady()) return [];
  const jobs = await executionQueue.getFailed(0, 25);
  return jobs.map((job) => ({
    id: String(job.id),
    workflowId: job.data?.workflowId,
    executionId: job.data?.executionId,
    failedReason: job.failedReason,
    attemptsMade: job.attemptsMade,
    timestamp: job.timestamp
  }));
};

export const shutdownQueueSystem = async () => {
  await executionWorker?.close().catch(() => {});
  await executionQueue?.close().catch(() => {});
  await redisConnection?.quit().catch(() => {});
  redisAvailable = false;
};
