import pino from 'pino';
import { environment } from '../config/environment.js';

export const logger = pino({
  level: environment.logLevel,
  redact: {
    paths: ['password', 'accessToken', 'refreshToken', 'req.headers.authorization', 'req.headers.cookie'],
    censor: '[REDACTED]'
  }
});
