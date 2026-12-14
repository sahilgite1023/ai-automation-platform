import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Workflow from '../models/Workflow.js';
import Credential from '../models/Credential.js';
import { listToolCatalog } from '../tools/toolRegistry.js';
import { resolveDecryptedCredential } from '../services/credentialService.js';
import { generateAIResponse } from '../services/geminiService.js';
import { safeFetch } from '../utils/urlSecurity.js';
import {
  dispatchWorkflowExecution,
  getQueueJobStatus,
  getQueueStatus,
  listFailedQueueJobs
} from '../services/queueService.js';
import { getActiveScheduleCount } from '../services/schedulerService.js';

// In-memory store of verified integration tests keyed by `${userId}:${provider}`
const integrationTestCache = new Map();

const getCachedTest = (userId, provider) =>
  integrationTestCache.get(`${userId.toString()}:${provider}`) || {
    tested: false,
    testStatus: 'untested',
    lastTestedAt: null,
    testMessage: null
  };

export const getHealth = async (req, res) => {
  const dbStateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  const dbState = dbStateMap[mongoose.connection.readyState] || 'unknown';
  const queue = await getQueueStatus();

  return res.status(200).json({
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: dbState,
    queue,
    activeSchedules: getActiveScheduleCount()
  });
};

export const getToolCatalog = (req, res) => {
  return res.status(200).json({
    tools: listToolCatalog()
  });
};

export const getIntegrationsStatus = async (req, res, next) => {
  try {
    const userCredentials = await Credential.find({ owner: req.user._id })
      .select('provider name maskedPreview')
      .lean();

    const userHasTelegram = userCredentials.some((c) => c.provider === 'telegram');
    const userHasGemini = userCredentials.some((c) => c.provider === 'gemini');
    const userHasSerper = userCredentials.some((c) => c.provider === 'serper');

    const sharedTelegramAllowed =
      Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) &&
      process.env.TELEGRAM_ALLOWED_USER_ID === req.user._id.toString();

    const geminiTest = getCachedTest(req.user._id, 'gemini');
    const telegramTest = getCachedTest(req.user._id, 'telegram');
    const httpTest = getCachedTest(req.user._id, 'http');
    const serperTest = getCachedTest(req.user._id, 'serper');

    return res.status(200).json({
      integrations: {
        gemini: {
          configured: Boolean(process.env.GEMINI_API_KEY) || userHasGemini,
          source: userHasGemini ? 'user_credential' : process.env.GEMINI_API_KEY ? 'environment' : 'none',
          model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
          ...geminiTest
        },
        telegram: {
          configured: userHasTelegram || sharedTelegramAllowed,
          source: userHasTelegram ? 'user_credential' : sharedTelegramAllowed ? 'environment' : 'none',
          ...telegramTest
        },
        http: {
          configured: true,
          ssrfProtection: true,
          maxResponseBytes: 512 * 1024,
          ...httpTest
        },
        serper: {
          configured: Boolean(process.env.SERPER_API_KEY) || userHasSerper,
          source: userHasSerper ? 'user_credential' : process.env.SERPER_API_KEY ? 'environment' : 'none',
          ...serperTest
        }
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const testIntegrationConnection = async (req, res, next) => {
  try {
    const { provider } = req.params;
    const userId = req.user._id.toString();
    const now = new Date().toISOString();

    if (!['gemini', 'telegram', 'http', 'serper'].includes(provider)) {
      return res.status(400).json({ message: `Unsupported provider: ${provider}` });
    }

    let ok = false;
    let message = '';

    try {
      if (provider === 'gemini') {
        const cred = await resolveDecryptedCredential({ ownerId: req.user._id, provider: 'gemini' }).catch(() => null);
        const apiKey = cred?.apiKey || process.env.GEMINI_API_KEY;
        if (!apiKey) {
          throw new Error('Gemini API key is not configured');
        }
        await generateAIResponse('Reply with OK', null, { apiKey, model: cred?.model });
        ok = true;
        message = 'Gemini API responded successfully.';
      } else if (provider === 'telegram') {
        const cred = await resolveDecryptedCredential({ ownerId: req.user._id, provider: 'telegram' }).catch(() => null);
        const sharedAllowed =
          Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) &&
          process.env.TELEGRAM_ALLOWED_USER_ID === userId;
        const botToken = cred?.botToken || (sharedAllowed ? process.env.TELEGRAM_BOT_TOKEN : null);
        if (!botToken) {
          throw new Error('Telegram bot credential is not configured for this account');
        }
        const resp = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
          signal: AbortSignal.timeout(8000),
          redirect: 'error'
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          throw new Error(data?.description || 'Telegram bot verification failed');
        }
        ok = true;
        message = `Verified bot @${data.result?.username || 'telegram_bot'}.`;
      } else if (provider === 'http') {
        const probe = await safeFetch('https://jsonplaceholder.typicode.com/posts/1', {
          method: 'GET',
          timeoutMs: 8000,
          maxBytes: 64 * 1024
        });
        if (!probe.ok) {
          throw new Error(`HTTP probe returned status ${probe.status}`);
        }
        ok = true;
        message = 'SSRF-guarded outbound HTTP client verified.';
      } else if (provider === 'serper') {
        const cred = await resolveDecryptedCredential({ ownerId: req.user._id, provider: 'serper' }).catch(() => null);
        const apiKey = cred?.apiKey || process.env.SERPER_API_KEY;
        if (!apiKey) {
          throw new Error('Serper.dev API key is not configured');
        }
        const probe = await safeFetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': apiKey,
            'Content-Type': 'application/json'
          },
          body: { q: 'software engineer', num: 1 },
          timeoutMs: 8000,
          maxBytes: 64 * 1024
        });
        if (!probe.ok) {
          throw new Error(`Serper API returned status ${probe.status}`);
        }
        ok = true;
        message = 'Serper.dev Google Search API verified.';
      }
    } catch (err) {
      ok = false;
      message = err.message || 'Connection test failed';
    }

    const record = {
      tested: true,
      testStatus: ok ? 'verified' : 'failed',
      lastTestedAt: now,
      testMessage: message
    };

    integrationTestCache.set(`${userId}:${provider}`, record);

    return res.status(200).json({
      provider,
      ...record
    });
  } catch (error) {
    return next(error);
  }
};

export const getQueueOverview = async (req, res, next) => {
  try {
    const [status, failedJobs] = await Promise.all([
      getQueueStatus(),
      listFailedQueueJobs()
    ]);
    return res.status(200).json({
      ...status,
      activeSchedules: getActiveScheduleCount(),
      failedJobs
    });
  } catch (error) {
    return next(error);
  }
};

export const getQueueJob = async (req, res, next) => {
  try {
    const job = await getQueueJobStatus(req.params.jobId);
    if (!job) {
      return res.status(404).json({ message: 'Queue job not found' });
    }
    return res.status(200).json({ job });
  } catch (error) {
    return next(error);
  }
};

export const triggerWebhookWorkflow = async (req, res, next) => {
  try {
    const { workflowId, token } = req.params;
    if (!mongoose.isObjectIdOrHexString(workflowId) || !token) {
      return res.status(400).json({ message: 'Invalid webhook parameters' });
    }

    const workflow = await Workflow.findById(workflowId).select('+webhookToken');
    if (!workflow || !workflow.isActive || !workflow.webhookToken) {
      return res.status(404).json({ message: 'Active webhook workflow not found' });
    }

    const expectedBuf = Buffer.from(workflow.webhookToken);
    const providedBuf = Buffer.from(String(token));
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return res.status(401).json({ message: 'Invalid webhook token' });
    }

    const dispatch = await dispatchWorkflowExecution({
      workflowId: workflow._id,
      userId: workflow.owner,
      triggerType: 'webhook',
      triggerPayload: {
        headers: {
          'content-type': req.headers['content-type'] || null,
          'user-agent': req.headers['user-agent'] || null
        },
        query: req.query,
        body: req.body
      },
      preferAsync: true
    });

    return res.status(dispatch.queued ? 202 : 200).json({
      message: dispatch.queued ? 'Webhook workflow queued' : 'Webhook workflow executed',
      executionId: dispatch.execution._id,
      status: dispatch.execution.status,
      mode: dispatch.mode
    });
  } catch (error) {
    return next(error);
  }
};
