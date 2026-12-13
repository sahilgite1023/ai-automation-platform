import { Cron } from 'croner';
import Workflow from '../models/Workflow.js';
import { dispatchWorkflowExecution } from './queueService.js';
import { ValidationError } from '../utils/errors.js';

const activeCronJobs = new Map();

export const validateCronAndTimezone = (cronExpression, timezone = 'UTC') => {
  if (typeof cronExpression !== 'string' || !cronExpression.trim()) {
    throw new ValidationError('Cron expression is required');
  }
  try {
    // Validate timezone via Intl
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    throw new ValidationError(`Invalid timezone: ${timezone}`);
  }
  try {
    const job = new Cron(cronExpression.trim(), { timezone, paused: true });
    const nextRun = job.nextRun();
    job.stop();
    return {
      valid: true,
      nextRunAt: nextRun || null
    };
  } catch {
    throw new ValidationError(`Invalid cron expression: ${cronExpression}`);
  }
};

export const unregisterWorkflowSchedule = (workflowId) => {
  const key = workflowId.toString();
  const existing = activeCronJobs.get(key);
  if (existing) {
    existing.stop();
    activeCronJobs.delete(key);
  }
};

export const syncWorkflowSchedule = async (workflow) => {
  const key = workflow._id.toString();
  unregisterWorkflowSchedule(key);

  const scheduleNode = workflow.nodes?.find((n) => n.type === 'scheduleTrigger');
  const cronExpression = workflow.schedule?.cronExpression || scheduleNode?.data?.cronExpression;
  const timezone = workflow.schedule?.timezone || scheduleNode?.data?.timezone || 'UTC';
  const enabled = Boolean(workflow.isActive && (workflow.schedule?.enabled || scheduleNode));

  if (!enabled || !cronExpression) {
    return null;
  }

  const { nextRunAt } = validateCronAndTimezone(cronExpression, timezone);

  const job = new Cron(
    cronExpression.trim(),
    { timezone, protect: true },
    async () => {
      try {
        const latest = await Workflow.findById(workflow._id).select('isActive owner schedule');
        if (!latest || !latest.isActive) {
          unregisterWorkflowSchedule(workflow._id);
          return;
        }
        await dispatchWorkflowExecution({
          workflowId: latest._id,
          userId: latest.owner,
          triggerType: 'schedule',
          triggerPayload: {
            scheduledAt: new Date().toISOString(),
            cronExpression,
            timezone
          },
          preferAsync: true
        });
        await Workflow.updateOne(
          { _id: latest._id },
          {
            $set: {
              'schedule.lastRunAt': new Date(),
              'schedule.nextRunAt': job.nextRun()
            }
          }
        );
      } catch (err) {
        console.error(`[Scheduler] Failed scheduled run for ${key}:`, err.message);
      }
    }
  );

  activeCronJobs.set(key, job);
  return { cronExpression, timezone, nextRunAt };
};

export const initScheduler = async () => {
  try {
    const workflows = await Workflow.find({ isActive: true });
    let count = 0;
    for (const wf of workflows) {
      const hasSchedule = wf.schedule?.enabled || wf.nodes?.some((n) => n.type === 'scheduleTrigger');
      if (hasSchedule) {
        await syncWorkflowSchedule(wf).catch(() => {});
        count += 1;
      }
    }
    console.log(`[Scheduler] Loaded ${count} active scheduled workflow(s)`);
  } catch (err) {
    console.error('[Scheduler] Failed to initialize:', err.message);
  }
};

export const stopAllSchedules = () => {
  for (const job of activeCronJobs.values()) {
    job.stop();
  }
  activeCronJobs.clear();
};

export const getActiveScheduleCount = () => activeCronJobs.size;
