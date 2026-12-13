import { AppError } from '../utils/errors.js';

export const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
};

/**
 * Centralized Express error handler. Masks unexpected internal errors and
 * preserves safe operational validation/auth messages.
 */
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      message: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
      ...(err.executionId ? { executionId: err.executionId } : {})
    });
  }

  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({
      message: err.message || 'Invalid request data',
      code: 'VALIDATION_ERROR'
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      message: 'Resource already exists',
      code: 'CONFLICT'
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Malformed JSON request body',
      code: 'INVALID_JSON'
    });
  }

  console.error('[UnhandledError]', err?.message || err);

  return res.status(500).json({
    message: 'Internal server error',
    code: 'INTERNAL_ERROR'
  });
};
