import rateLimit from 'express-rate-limit';
import { ApiError } from '../utils/ApiError.js';

const defaultHandler = (req, res, next, options) => {
  return next(new ApiError(429, 'RATE_LIMITED', 'Too many requests, please try again later'));
};

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: defaultHandler
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: defaultHandler
});
