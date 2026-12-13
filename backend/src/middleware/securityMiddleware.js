import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import cors from 'cors';

export const createCorsMiddleware = () => {
  const rawOrigins =
    process.env.CORS_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000';
  const allowedOrigins = new Set(
    rawOrigins
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );

  return cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl without Origin header
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Webhook-Signature']
  });
};

export const createHelmetMiddleware = () =>
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  });

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 60),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts, please try again later.' }
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.API_RATE_LIMIT_MAX || 300),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Rate limit exceeded, please slow down.' }
});

export const executionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.EXECUTION_RATE_LIMIT_MAX || 60),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many workflow execution requests, please wait.' }
});
