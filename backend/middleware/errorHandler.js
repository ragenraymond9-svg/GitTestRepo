import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { environment } from '../config/environment.js';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: { code: err.code, details: err.details || undefined }
    });
  }

  logger.error({ err }, 'Unhandled application error');

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: {
      code: 'INTERNAL_ERROR',
      details: environment.nodeEnv === 'development' ? err.message : undefined
    }
  });
}
