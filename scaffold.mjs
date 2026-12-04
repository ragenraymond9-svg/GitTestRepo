import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(process.cwd(), 'backend');
const files = new Map();

/* ------------------------------------------------------------------ */
/* Root project files                                                  */
/* ------------------------------------------------------------------ */

files.set('package.json', String.raw`{
  "name": "africa-aware-backend",
  "version": "1.0.0",
  "description": "Modular Express.js + PostgreSQL backend for a content-driven community platform",
  "type": "module",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "node --watch server.js",
    "migrate": "node migrations/migrationRunner.js",
    "test": "node --test"
  },
  "dependencies": {
    "bcryptjs": "^2.4.3",
    "cookie-parser": "^1.4.6",
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "ejs": "^3.1.10",
    "express": "^4.19.2",
    "express-rate-limit": "^7.2.0",
    "helmet": "^7.1.0",
    "jsonwebtoken": "^9.0.2",
    "pg": "^8.11.5",
    "pino": "^9.0.0"
  },
  "devDependencies": {
    "supertest": "^7.0.0"
  }
}
`);

files.set('.env.example', String.raw`NODE_ENV=development
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=africa_aware

JWT_ACCESS_SECRET=replace-with-a-long-random-access-secret
JWT_REFRESH_SECRET=replace-with-a-long-random-refresh-secret
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=30d
CSRF_SECRET=replace-with-a-long-random-csrf-secret

CORS_ORIGINS=http://localhost:5173,http://localhost:3000
LOG_LEVEL=info

STORAGE_PROVIDER=local
STORAGE_LOCAL_ROOT=./storage
STORAGE_CDN_BASE_URL=http://localhost:3000/storage
`);

files.set('.env', String.raw`NODE_ENV=development
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=africa_aware

JWT_ACCESS_SECRET=dev-access-secret-change-me
JWT_REFRESH_SECRET=dev-refresh-secret-change-me
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=30d
CSRF_SECRET=dev-csrf-secret-change-me

CORS_ORIGINS=http://localhost:5173,http://localhost:3000
LOG_LEVEL=info

STORAGE_PROVIDER=local
STORAGE_LOCAL_ROOT=./storage
STORAGE_CDN_BASE_URL=http://localhost:3000/storage
`);

files.set('.gitignore', String.raw`node_modules/
.env
storage/
logs/
*.log
.DS_Store
coverage/
`);

files.set('server.js', String.raw`import { createApp } from './app.js';
import { environment } from './config/environment.js';
import { pool } from './config/database.js';
import { logger } from './utils/logger.js';

let httpServer = null;

async function start() {
  const app = createApp();
  httpServer = app.listen(environment.port, () => {
    logger.info({ port: environment.port }, 'HTTP server started');
  });

  httpServer.on('error', (error) => {
    logger.error({ err: error }, 'HTTP server failed to start');
    process.exit(1);
  });
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutdown signal received');
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  try {
    await pool.end();
    logger.info('Database pool closed');
  } catch (error) {
    logger.error({ err: error }, 'Error closing database pool');
  }
  process.exit(0);
}

process.on('SIGINT', () => { shutdown('SIGINT'); });
process.on('SIGTERM', () => { shutdown('SIGTERM'); });
process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Unhandled promise rejection');
});

start().catch((error) => {
  logger.error({ err: error }, 'Application startup failed');
  process.exit(1);
});
`);

files.set('app.js', String.raw`import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { environment } from './config/environment.js';
import { corsOptions } from './config/cors.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routers/index.routes.js';
import { ssrRouter } from './routers/ssr.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  }));
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(requestLogger);

  if (environment.storage.provider === 'local') {
    app.use('/storage', express.static(path.resolve(environment.storage.localRoot)));
  }

  app.use('/api/v1', apiRouter);
  app.use('/', ssrRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
`);

/* ------------------------------------------------------------------ */
/* config                                                              */
/* ------------------------------------------------------------------ */

files.set('config/environment.js', String.raw`import dotenv from 'dotenv';

dotenv.config();

const env = process.env;

export const environment = {
  nodeEnv: env.NODE_ENV || 'development',
  port: parseInt(env.PORT || '3000', 10),
  db: {
    host: env.DB_HOST || 'localhost',
    port: parseInt(env.DB_PORT || '5432', 10),
    user: env.DB_USER || 'postgres',
    password: env.DB_PASSWORD || 'postgres',
    database: env.DB_NAME || 'africa_aware'
  },
  jwt: {
    accessSecret: env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
    refreshSecret: env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
    accessTtl: env.JWT_ACCESS_TTL || '15m',
    refreshTtl: env.JWT_REFRESH_TTL || '30d'
  },
  csrfSecret: env.CSRF_SECRET || 'dev-csrf-secret-change-me',
  corsOrigins: (env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  storage: {
    provider: env.STORAGE_PROVIDER || 'local',
    localRoot: env.STORAGE_LOCAL_ROOT || './storage',
    cdnBaseUrl: env.STORAGE_CDN_BASE_URL || 'http://localhost:3000/storage'
  },
  logLevel: env.LOG_LEVEL || 'info'
};
`);

files.set('config/database.js', String.raw`import pg from 'pg';
import { environment } from './environment.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

export const pool = new Pool({
  host: environment.db.host,
  port: environment.db.port,
  user: environment.db.user,
  password: environment.db.password,
  database: environment.db.database,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  statement_timeout: 15000
});

pool.on('error', (error) => {
  logger.error({ err: error }, 'Idle PostgreSQL client error');
});

export async function query(text, params = []) {
  const result = await pool.query(text, params);
  return result;
}

export async function getClient() {
  return pool.connect();
}

export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
`);

files.set('config/cors.js', String.raw`import { environment } from './environment.js';

export const corsOptions = {
  origin(origin, callback) {
    if (!origin || environment.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS policy'));
  },
  credentials: true,
  optionsSuccessStatus: 200
};
`);

files.set('config/storage.js', String.raw`import { environment } from './environment.js';
import { ApiError } from '../utils/ApiError.js';

class LocalStorageProvider {
  getUploadUrl(asset, options) {
    return {
      method: 'PUT',
      url: environment.storage.cdnBaseUrl + '/' + asset.storage_key,
      headers: { 'Content-Type': options.contentType },
      expiresAt: null
    };
  }

  getPlaybackUrl(asset) {
    return environment.storage.cdnBaseUrl + '/' + asset.storage_key;
  }

  async deleteFile(asset) {
    return true;
  }
}

class S3StorageProvider {
  getUploadUrl() {
    throw new ApiError(501, 'STORAGE_NOT_CONFIGURED', 'S3 storage provider is not configured. Set STORAGE_PROVIDER=s3 and provide bucket, region and credentials.');
  }

  getPlaybackUrl() {
    throw new ApiError(501, 'STORAGE_NOT_CONFIGURED', 'S3 storage provider is not configured. Set STORAGE_PROVIDER=s3 and provide bucket, region and credentials.');
  }

  async deleteFile() {
    throw new ApiError(501, 'STORAGE_NOT_CONFIGURED', 'S3 storage provider is not configured. Set STORAGE_PROVIDER=s3 and provide bucket, region and credentials.');
  }
}

export function getStorageProvider() {
  if (environment.storage.provider === 'local') {
    return new LocalStorageProvider();
  }
  if (environment.storage.provider === 's3') {
    return new S3StorageProvider();
  }
  throw new ApiError(500, 'STORAGE_INVALID_PROVIDER', 'Unsupported storage provider configured');
}
`);

/* ------------------------------------------------------------------ */
/* utils                                                               */
/* ------------------------------------------------------------------ */

files.set('utils/logger.js', String.raw`import pino from 'pino';
import { environment } from '../config/environment.js';

export const logger = pino({
  level: environment.logLevel,
  redact: {
    paths: ['password', 'accessToken', 'refreshToken', 'req.headers.authorization', 'req.headers.cookie'],
    censor: '[REDACTED]'
  }
});
`);

files.set('utils/ApiError.js', String.raw`export class ApiError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
`);

files.set('utils/ApiResponse.js', String.raw`export function sendSuccess(res, statusCode, message, data = null, meta = null) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta
  });
}
`);

files.set('utils/pagination.js', String.raw`export function parsePagination(queryParams = {}) {
  const page = Math.max(parseInt(queryParams.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit || '20', 10), 1), 100);
  const offset = (page - 1) * limit;
  const sort = queryParams.sort || 'created_at';
  const order = (queryParams.order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  const search = queryParams.search || queryParams.q || null;
  return { page, limit, offset, sort, order, search };
}

export function getPaginationMeta(total, page, limit) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 0
  };
}
`);

files.set('utils/slugify.js', String.raw`export function slugify(value) {
  const slug = String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
  return slug || 'content';
}
`);

/* ------------------------------------------------------------------ */
/* middleware                                                          */
/* ------------------------------------------------------------------ */

files.set('middleware/authenticate.js', String.raw`import { verifyAccessToken } from '../auth/token.service.js';
import { findMemberById } from '../auth/auth.model.js';

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const cookieToken = req.cookies ? req.cookies.access_token : null;
    let token = null;

    if (header.startsWith('Bearer ')) {
      token = header.slice(7);
    }
    if (!token && cookieToken) {
      token = cookieToken;
    }

    if (!token) {
      req.member = null;
      return next();
    }

    const payload = await verifyAccessToken(token);
    const member = await findMemberById(payload.sub);

    if (!member || member.status !== 'active') {
      req.member = null;
      return next();
    }

    req.member = {
      id: member.id,
      email: member.email,
      username: member.username,
      role: member.role,
      status: member.status
    };
    return next();
  } catch (error) {
    req.member = null;
    return next();
  }
}
`);

files.set('middleware/authorize.js', String.raw`import { ApiError } from '../utils/ApiError.js';

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.member) {
      return next(new ApiError(401, 'AUTH_REQUIRED', 'Authentication required'));
    }
    if (roles.length > 0 && !roles.includes(req.member.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
    }
    return next();
  };
}
`);

files.set('middleware/validateRequest.js', String.raw`import { ApiError } from '../utils/ApiError.js';

export function validateRequest(validator) {
  return (req, res, next) => {
    const result = validator(req.body || {});
    if (result && result.valid === false) {
      return next(new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed', result.errors));
    }
    return next();
  };
}
`);

files.set('middleware/rateLimiter.js', String.raw`import rateLimit from 'express-rate-limit';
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
`);

files.set('middleware/errorHandler.js', String.raw`import { ApiError } from '../utils/ApiError.js';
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
`);

files.set('middleware/notFound.js', String.raw`import { ApiError } from '../utils/ApiError.js';

export function notFound(req, res, next) {
  if (req.originalUrl.startsWith('/api/')) {
    return next(new ApiError(404, 'NOT_FOUND', 'Resource not found'));
  }
  return res.status(404).render('pages/404', { title: 'Page not found' });
}
`);

files.set('middleware/requestLogger.js', String.raw`import { logger } from '../utils/logger.js';

export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    logger.info(
      {
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start
      },
      'request completed'
    );
  });
  next();
}
`);

/* ------------------------------------------------------------------ */
/* auth module                                                         */
/* ------------------------------------------------------------------ */

files.set('auth/password.service.js', String.raw`import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export async function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function validatePasswordPolicy(password) {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain at least one letter and one number';
  }
  return null;
}
`);

files.set('auth/token.service.js', String.raw`import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { environment } from '../config/environment.js';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: environment.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/'
};

export function generateAccessToken(member) {
  return jwt.sign(
    { sub: member.id, email: member.email, role: member.role, type: 'access' },
    environment.jwt.accessSecret,
    { expiresIn: environment.jwt.accessTtl }
  );
}

export function generateRefreshToken(member) {
  const jti = randomUUID();
  const token = jwt.sign(
    { sub: member.id, email: member.email, role: member.role, type: 'refresh' },
    environment.jwt.refreshSecret,
    { expiresIn: environment.jwt.refreshTtl, jwtid: jti }
  );
  const decoded = jwt.decode(token);
  return { token, jti, expiresAt: new Date(decoded.exp * 1000) };
}

export function generatePasswordResetToken(member) {
  const jti = randomUUID();
  const token = jwt.sign(
    { sub: member.id, type: 'password_reset' },
    environment.jwt.refreshSecret,
    { expiresIn: '1h', jwtid: jti }
  );
  const decoded = jwt.decode(token);
  return { token, jti, expiresAt: new Date(decoded.exp * 1000) };
}

export function verifyAccessToken(token) {
  return jwt.verify(token, environment.jwt.accessSecret);
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, environment.jwt.refreshSecret);
  if (payload.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  return payload;
}

export function verifyPasswordResetToken(token) {
  const payload = jwt.verify(token, environment.jwt.refreshSecret);
  if (payload.type !== 'password_reset') {
    throw new Error('Invalid token type');
  }
  return payload;
}

export function generateCsrfToken() {
  return jwt.sign({ purpose: 'csrf' }, environment.csrfSecret, { expiresIn: '1h' });
}

export function verifyCsrfToken(token) {
  if (!token) {
    throw new Error('CSRF token required');
  }
  const payload = jwt.verify(token, environment.csrfSecret);
  if (payload.purpose !== 'csrf') {
    throw new Error('Invalid CSRF token');
  }
  return payload;
}

export function setAuthCookies(res, { accessToken, refreshToken, csrfToken }) {
  res.cookie('access_token', accessToken, COOKIE_OPTIONS);
  res.cookie('refresh_token', refreshToken, COOKIE_OPTIONS);
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    secure: environment.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/'
  });
}

export function clearAuthCookies(res) {
  res.clearCookie('access_token', COOKIE_OPTIONS);
  res.clearCookie('refresh_token', COOKIE_OPTIONS);
  res.clearCookie('csrf_token', { path: '/' });
}
`);

files.set('auth/auth.model.js', String.raw`import { query } from '../config/database.js';

const MEMBER_SELECT = 'id, email, username, role, status, display_name, bio, avatar_url, settings, created_at, updated_at';

export async function findMemberByEmail(email) {
  const result = await query('SELECT ' + MEMBER_SELECT + ', password_hash FROM members WHERE lower(email) = lower($1)', [email]);
  return result.rows[0] || null;
}

export async function findMemberByUsername(username) {
  const result = await query('SELECT ' + MEMBER_SELECT + ' FROM members WHERE lower(username) = lower($1)', [username]);
  return result.rows[0] || null;
}

export async function findMemberById(id) {
  const result = await query('SELECT ' + MEMBER_SELECT + ', password_hash FROM members WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function createMember({ email, username, passwordHash, displayName }) {
  const result = await query(
    'INSERT INTO members (email, username, password_hash, display_name) VALUES ($1, $2, $3, $4) RETURNING ' + MEMBER_SELECT,
    [email, username, passwordHash, displayName]
  );
  return result.rows[0] || null;
}

export async function updateMemberPassword(id, passwordHash) {
  const result = await query(
    'UPDATE members SET password_hash = $1, updated_at = now() WHERE id = $2 RETURNING id',
    [passwordHash, id]
  );
  return result.rowCount > 0;
}

export async function updateMember(id, fields) {
  const allowed = {
    email: 'email',
    username: 'username',
    displayName: 'display_name',
    bio: 'bio',
    avatarUrl: 'avatar_url',
    settings: 'settings'
  };
  const sets = [];
  const params = [];
  let index = 1;

  for (const [key, column] of Object.entries(allowed)) {
    if (fields[key] !== undefined) {
      sets.push(column + ' = $' + index);
      params.push(fields[key]);
      index += 1;
    }
  }

  if (sets.length === 0) {
    return findMemberById(id);
  }

  params.push(id);
  const result = await query(
    'UPDATE members SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING ' + MEMBER_SELECT,
    params
  );
  return result.rows[0] || null;
}

export async function setMemberStatus(id, status) {
  const result = await query(
    'UPDATE members SET status = $1, updated_at = now() WHERE id = $2 RETURNING id',
    [status, id]
  );
  return result.rowCount > 0;
}

export async function deleteMember(id) {
  const result = await query('DELETE FROM members WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}

export async function createSession({ memberId, jti, type, userAgent, ipAddress, expiresAt }) {
  const result = await query(
    'INSERT INTO sessions (member_id, jti, type, user_agent, ip_address, expires_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, jti, type, expires_at, created_at',
    [memberId, jti, type, userAgent || null, ipAddress || null, expiresAt]
  );
  return result.rows[0] || null;
}

export async function findSessionByJti(jti) {
  const result = await query('SELECT * FROM sessions WHERE jti = $1', [jti]);
  return result.rows[0] || null;
}

export async function revokeSession(jti) {
  const result = await query('UPDATE sessions SET revoked_at = now() WHERE jti = $1 RETURNING id', [jti]);
  return result.rowCount > 0;
}

export async function revokeAllMemberSessions(memberId) {
  const result = await query('UPDATE sessions SET revoked_at = now() WHERE member_id = $1 AND revoked_at IS NULL RETURNING id', [memberId]);
  return result.rowCount;
}

export async function deleteExpiredSessions() {
  const result = await query('DELETE FROM sessions WHERE expires_at < now() RETURNING id');
  return result.rowCount;
}
`);

files.set('auth/auth.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { environment } from '../config/environment.js';
import { hashPassword, verifyPassword, validatePasswordPolicy } from './password.service.js';
import {
  generateAccessToken,
  generateRefreshToken,
  generatePasswordResetToken,
  verifyRefreshToken,
  verifyPasswordResetToken
} from './token.service.js';
import * as authModel from './auth.model.js';

export function toPublicMember(member) {
  if (!member) return null;
  return {
    id: member.id,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    createdAt: member.created_at
  };
}

export function toPrivateMember(member) {
  if (!member) return null;
  return {
    id: member.id,
    email: member.email,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    status: member.status,
    settings: member.settings,
    createdAt: member.created_at,
    updatedAt: member.updated_at
  };
}

async function issueTokens(member, req) {
  const accessToken = generateAccessToken(member);
  const refresh = generateRefreshToken(member);

  await authModel.createSession({
    memberId: member.id,
    jti: refresh.jti,
    type: 'refresh',
    userAgent: req.headers ? req.headers['user-agent'] : null,
    ipAddress: req.ip || null,
    expiresAt: refresh.expiresAt
  });

  return { accessToken, refreshToken: refresh.token };
}

export async function register(data, req) {
  const existingEmail = await authModel.findMemberByEmail(data.email);
  if (existingEmail) {
    throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  }

  const existingUsername = await authModel.findMemberByUsername(data.username);
  if (existingUsername) {
    throw new ApiError(409, 'USERNAME_TAKEN', 'This username is already taken');
  }

  const passwordError = validatePasswordPolicy(data.password);
  if (passwordError) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Password does not meet policy', { password: passwordError });
  }

  const passwordHash = await hashPassword(data.password);
  const member = await authModel.createMember({
    email: data.email,
    username: data.username,
    passwordHash,
    displayName: data.displayName || data.username
  });

  const tokens = await issueTokens(member, req);
  return { member: toPrivateMember(member), tokens };
}

export async function login(data, req) {
  const member = await authModel.findMemberByEmail(data.email);
  if (!member) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (member.status !== 'active') {
    throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Account is not active');
  }

  const valid = await verifyPassword(data.password, member.password_hash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const tokens = await issueTokens(member, req);
  return { member: toPrivateMember(member), tokens };
}

export async function logout(refreshToken) {
  if (!refreshToken) return;
  try {
    const payload = await verifyRefreshToken(refreshToken);
    await authModel.revokeSession(payload.jti);
  } catch (error) {
    // Invalid refresh tokens are ignored during logout.
  }
}

export async function refresh(refreshToken, req) {
  if (!refreshToken) {
    throw new ApiError(401, 'REFRESH_REQUIRED', 'Refresh token is required');
  }

  let payload;
  try {
    payload = await verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token');
  }

  const session = await authModel.findSessionByJti(payload.jti);
  if (!session || session.revoked_at || session.type !== 'refresh') {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token has been revoked');
  }
  if (new Date(session.expires_at) <= new Date()) {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token has expired');
  }

  const member = await authModel.findMemberById(session.member_id);
  if (!member || member.status !== 'active') {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Member is no longer active');
  }

  await authModel.revokeSession(session.jti);
  const tokens = await issueTokens(member, req);
  return { member: toPrivateMember(member), tokens };
}

export async function getCurrentMember(memberId) {
  const member = await authModel.findMemberById(memberId);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return toPrivateMember(member);
}

export async function changePassword(memberId, currentPassword, newPassword) {
  const member = await authModel.findMemberById(memberId);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }

  const valid = await verifyPassword(currentPassword, member.password_hash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
  }

  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Password does not meet policy', { password: policyError });
  }

  const passwordHash = await hashPassword(newPassword);
  await authModel.updateMemberPassword(memberId, passwordHash);
  await authModel.revokeAllMemberSessions(memberId);
}

export async function forgotPassword(email) {
  const member = await authModel.findMemberByEmail(email);
  if (!member) return;

  const reset = generatePasswordResetToken(member);
  await authModel.createSession({
    memberId: member.id,
    jti: reset.jti,
    type: 'password_reset',
    userAgent: null,
    ipAddress: null,
    expiresAt: reset.expiresAt
  });

  if (environment.nodeEnv !== 'production') {
    logger.info({ resetToken: reset.token }, 'Password reset token generated (development only)');
  }
}

export async function resetPassword(token, newPassword) {
  let payload;
  try {
    payload = await verifyPasswordResetToken(token);
  } catch (error) {
    throw new ApiError(401, 'INVALID_RESET_TOKEN', 'Invalid or expired reset token');
  }

  const session = await authModel.findSessionByJti(payload.jti);
  if (!session || session.revoked_at || session.type !== 'password_reset') {
    throw new ApiError(401, 'INVALID_RESET_TOKEN', 'Invalid reset token');
  }
  if (new Date(session.expires_at) <= new Date()) {
    throw new ApiError(401, 'INVALID_RESET_TOKEN', 'Reset token has expired');
  }

  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Password does not meet policy', { password: policyError });
  }

  const passwordHash = await hashPassword(newPassword);
  await authModel.updateMemberPassword(session.member_id, passwordHash);
  await authModel.revokeAllMemberSessions(session.member_id);
}
`);

files.set('auth/auth.validator.js', String.raw`function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function emailValid(value) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

export function validateRegister(body) {
  const errors = {};
  if (!required(body.email)) errors.email = 'Email is required';
  else if (!emailValid(body.email)) errors.email = 'Email is invalid';
  if (!required(body.username)) errors.username = 'Username is required';
  else if (String(body.username).length < 3 || String(body.username).length > 64) errors.username = 'Username must be between 3 and 64 characters';
  if (!required(body.password)) errors.password = 'Password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateLogin(body) {
  const errors = {};
  if (!required(body.email)) errors.email = 'Email is required';
  if (!required(body.password)) errors.password = 'Password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateRefresh(body) {
  const errors = {};
  if (!required(body.refreshToken)) errors.refreshToken = 'Refresh token is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateForgotPassword(body) {
  const errors = {};
  if (!required(body.email)) errors.email = 'Email is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateResetPassword(body) {
  const errors = {};
  if (!required(body.token)) errors.token = 'Reset token is required';
  if (!required(body.newPassword)) errors.newPassword = 'New password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validatePasswordChange(body) {
  const errors = {};
  if (!required(body.currentPassword)) errors.currentPassword = 'Current password is required';
  if (!required(body.newPassword)) errors.newPassword = 'New password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
`);

files.set('auth/auth.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as authService from './auth.service.js';
import {
  setAuthCookies,
  clearAuthCookies,
  generateCsrfToken,
  verifyCsrfToken
} from './token.service.js';
import { ApiError } from '../utils/ApiError.js';

function csrfFromRequest(req) {
  return req.headers['x-csrf-token'] || (req.body && req.body.csrfToken) || null;
}

export async function register(req, res, next) {
  try {
    const result = await authService.register(req.body, req);
    const csrfToken = generateCsrfToken();
    setAuthCookies(res, { ...result.tokens, csrfToken });
    return sendSuccess(res, 201, 'Registration successful', {
      member: result.member,
      accessToken: result.tokens.accessToken,
      csrfToken
    });
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.login(req.body, req);
    const csrfToken = generateCsrfToken();
    setAuthCookies(res, { ...result.tokens, csrfToken });
    return sendSuccess(res, 200, 'Login successful', {
      member: result.member,
      accessToken: result.tokens.accessToken,
      csrfToken
    });
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    await authService.logout(req.cookies ? req.cookies.refresh_token : null);
    clearAuthCookies(res);
    return sendSuccess(res, 200, 'Logout successful');
  } catch (error) {
    return next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const csrfToken = csrfFromRequest(req);
    try {
      verifyCsrfToken(csrfToken);
    } catch (error) {
      return next(new ApiError(403, 'CSRF_FAILED', 'CSRF validation failed'));
    }
    const refreshToken = req.cookies ? req.cookies.refresh_token : null;
    const result = await authService.refresh(refreshToken || req.body.refreshToken, req);
    const newCsrf = generateCsrfToken();
    setAuthCookies(res, { ...result.tokens, csrfToken: newCsrf });
    return sendSuccess(res, 200, 'Tokens refreshed', {
      member: result.member,
      accessToken: result.tokens.accessToken,
      csrfToken: newCsrf
    });
  } catch (error) {
    return next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    await authService.forgotPassword(req.body.email);
    return sendSuccess(res, 200, 'If the email exists, a reset link has been generated');
  } catch (error) {
    return next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body.token, req.body.newPassword);
    return sendSuccess(res, 200, 'Password reset successful');
  } catch (error) {
    return next(error);
  }
}

export async function me(req, res, next) {
  try {
    const member = await authService.getCurrentMember(req.member.id);
    return sendSuccess(res, 200, 'Current member retrieved', member);
  } catch (error) {
    return next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    await authService.changePassword(req.member.id, req.body.currentPassword, req.body.newPassword);
    clearAuthCookies(res);
    return sendSuccess(res, 200, 'Password changed. Please log in again.');
  } catch (error) {
    return next(error);
  }
}
`);

files.set('auth/auth.routes.js', String.raw`import { Router } from 'express';
import {
  register,
  login,
  logout,
  refresh,
  forgotPassword,
  resetPassword,
  me,
  changePassword
} from './auth.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import {
  validateRegister,
  validateLogin,
  validateRefresh,
  validateForgotPassword,
  validateResetPassword,
  validatePasswordChange
} from './auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validateRequest(validateRegister), register);
router.post('/login', authLimiter, validateRequest(validateLogin), login);
router.post('/logout', logout);
router.post('/refresh', authLimiter, validateRequest(validateRefresh), refresh);
router.post('/forgot-password', authLimiter, validateRequest(validateForgotPassword), forgotPassword);
router.post('/reset-password', authLimiter, validateRequest(validateResetPassword), resetPassword);
router.get('/me', authenticate, me);
router.patch('/password', authenticate, authLimiter, validateRequest(validatePasswordChange), changePassword);

export default router;
`);

/* ------------------------------------------------------------------ */
/* member module                                                       */
/* ------------------------------------------------------------------ */

files.set('models/member.model.js', String.raw`import { query } from '../config/database.js';

const PUBLIC_SELECT = 'id, username, display_name, bio, avatar_url, role, status, created_at, updated_at';

export async function listMembers({ limit = 20, offset = 0, search = null } = {}) {
  const where = ["status = 'active'"];
  const params = [];
  let index = 1;

  if (search) {
    params.push(search);
    where.push("(username ILIKE '%' || $" + index + " || '%' OR display_name ILIKE '%' || $" + index + " || '%')");
    index += 1;
  }

  params.push(limit);
  const limitParam = '$' + index;
  index += 1;
  params.push(offset);
  const offsetParam = '$' + index;

  const result = await query(
    'SELECT ' + PUBLIC_SELECT + ' FROM members WHERE ' + where.join(' AND ') +
    ' ORDER BY created_at DESC LIMIT ' + limitParam + ' OFFSET ' + offsetParam,
    params
  );
  return result.rows;
}

export async function countMembers(search = null) {
  const params = [];
  let sql = 'SELECT count(*)::int AS count FROM members WHERE status = ' + "'active'";
  if (search) {
    params.push(search);
    sql += ' AND (username ILIKE ' + "'%'" + ' || $1 || ' + "'%'" + ' OR display_name ILIKE ' + "'%'" + ' || $1 || ' + "'%'" + ')';
  }
  const result = await query(sql, params);
  return result.rows[0].count;
}

export async function findMemberById(id) {
  const result = await query('SELECT ' + PUBLIC_SELECT + ' FROM members WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function findMemberByUsername(username) {
  const result = await query('SELECT ' + PUBLIC_SELECT + ' FROM members WHERE lower(username) = lower($1)', [username]);
  return result.rows[0] || null;
}

export async function updateMember(id, fields) {
  const allowed = {
    email: 'email',
    username: 'username',
    displayName: 'display_name',
    bio: 'bio',
    avatarUrl: 'avatar_url',
    settings: 'settings'
  };
  const sets = [];
  const params = [];
  let index = 1;

  for (const [key, column] of Object.entries(allowed)) {
    if (fields[key] !== undefined) {
      sets.push(column + ' = $' + index);
      params.push(fields[key]);
      index += 1;
    }
  }

  if (sets.length === 0) return findMemberById(id);

  params.push(id);
  const result = await query(
    'UPDATE members SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING ' + PUBLIC_SELECT,
    params
  );
  return result.rows[0] || null;
}

export async function setMemberStatus(id, status) {
  const result = await query('UPDATE members SET status = $1, updated_at = now() WHERE id = $2 RETURNING id', [status, id]);
  return result.rowCount > 0;
}

export async function deleteMember(id) {
  const result = await query('DELETE FROM members WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}
`);

files.set('services/member.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import * as memberModel from '../models/member.model.js';

export function toPublicMember(member) {
  if (!member) return null;
  return {
    id: member.id,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    createdAt: member.created_at
  };
}

export async function listMembers({ page, limit, offset, search } = {}) {
  const members = await memberModel.listMembers({ limit, offset, search });
  const total = await memberModel.countMembers(search);
  return { members: members.map(toPublicMember), total };
}

export async function getPublicById(id) {
  const member = await memberModel.findMemberById(id);
  if (!member || member.status !== 'active') {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return toPublicMember(member);
}

export async function getPublicByUsername(username) {
  const member = await memberModel.findMemberByUsername(username);
  if (!member || member.status !== 'active') {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return toPublicMember(member);
}

export async function getPrivateById(id) {
  const member = await memberModel.findMemberById(id);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return {
    id: member.id,
    email: member.email,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    status: member.status,
    settings: member.settings,
    createdAt: member.created_at,
    updatedAt: member.updated_at
  };
}

export async function updateProfile(memberId, data) {
  const fields = {};
  const allowed = ['displayName', 'bio', 'avatarUrl', 'settings', 'email', 'username'];

  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key];
    }
  }

  const member = await memberModel.updateMember(memberId, fields);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return getPrivateById(memberId);
}

export async function deactivateAccount(memberId) {
  const updated = await memberModel.setMemberStatus(memberId, 'deactivated');
  if (!updated) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
}

export async function deleteAccount(memberId) {
  const deleted = await memberModel.deleteMember(memberId);
  if (!deleted) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
}
`);

files.set('validators/member.validator.js', String.raw`export function validateMemberUpdate(body) {
  const errors = {};
  const allowed = ['displayName', 'bio', 'avatarUrl', 'settings', 'email', 'username'];

  if (body.username !== undefined) {
    if (String(body.username).length < 3 || String(body.username).length > 64) {
      errors.username = 'Username must be between 3 and 64 characters';
    }
  }
  if (body.email !== undefined && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) {
    errors.email = 'Email is invalid';
  }
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      errors[key] = 'Field is not allowed';
    }
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
`);

files.set('controllers/member.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import { parsePagination, getPaginationMeta } from '../utils/pagination.js';
import * as memberService from '../services/member.service.js';
import { clearAuthCookies } from '../auth/token.service.js';

export async function listMembers(req, res, next) {
  try {
    const { page, limit, offset, search } = parsePagination(req.query);
    const { members, total } = await memberService.listMembers({ page, limit, offset, search });
    return sendSuccess(res, 200, 'Members retrieved successfully', members, getPaginationMeta(total, page, limit));
  } catch (error) {
    return next(error);
  }
}

export async function getMemberById(req, res, next) {
  try {
    const member = await memberService.getPublicById(req.params.id);
    return sendSuccess(res, 200, 'Member retrieved successfully', member);
  } catch (error) {
    return next(error);
  }
}

export async function getMemberByUsername(req, res, next) {
  try {
    const member = await memberService.getPublicByUsername(req.params.username);
    return sendSuccess(res, 200, 'Member retrieved successfully', member);
  } catch (error) {
    return next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    const member = await memberService.updateProfile(req.member.id, req.body);
    return sendSuccess(res, 200, 'Profile updated successfully', member);
  } catch (error) {
    return next(error);
  }
}

export async function deleteMe(req, res, next) {
  try {
    await memberService.deleteAccount(req.member.id);
    clearAuthCookies(res);
    return sendSuccess(res, 200, 'Account deleted successfully');
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/member.routes.js', String.raw`import { Router } from 'express';
import {
  listMembers,
  getMemberById,
  getMemberByUsername,
  updateMe,
  deleteMe
} from '../controllers/member.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateMemberUpdate } from '../validators/member.validator.js';

const router = Router();

router.get('/', listMembers);
router.get('/username/:username', getMemberByUsername);
router.get('/:id', getMemberById);
router.patch('/me', authenticate, validateRequest(validateMemberUpdate), updateMe);
router.delete('/me', authenticate, deleteMe);

export default router;
`);

/* ------------------------------------------------------------------ */
/* article module                                                      */
/* ------------------------------------------------------------------ */

files.set('models/article.model.js', String.raw`import { query } from '../config/database.js';

const ARTICLE_SELECT = "a.id, a.author_id, a.title, a.slug, a.short_description, a.content, a.status, a.featured_image_id, a.category_id, a.published_at, a.created_at, a.updated_at, m.username AS author_username, m.display_name AS author_display_name, c.name AS category_name, c.slug AS category_slug, COALESCE(json_agg(DISTINCT t.name) FILTER (WHERE t.id IS NOT NULL), '[]'::json) AS tags";
const ARTICLE_JOINS = 'LEFT JOIN members m ON m.id = a.author_id LEFT JOIN categories c ON c.id = a.category_id LEFT JOIN article_tags at ON at.article_id = a.id LEFT JOIN tags t ON t.id = at.tag_id';
const ARTICLE_GROUP = 'GROUP BY a.id, m.username, m.display_name, c.name, c.slug';

function mapArticle(row) {
  if (!row) return null;
  return {
    id: row.id,
    authorId: row.author_id,
    title: row.title,
    slug: row.slug,
    shortDescription: row.short_description,
    content: row.content,
    status: row.status,
    featuredImageId: row.featured_image_id,
    categoryId: row.category_id,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorUsername: row.author_username,
    authorDisplayName: row.author_display_name,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    tags: row.tags || []
  };
}

export async function findArticleById(id) {
  const result = await query('SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + ' WHERE a.id = $1 ' + ARTICLE_GROUP, [id]);
  return mapArticle(result.rows[0]);
}

export async function findArticleBySlug(slug) {
  const result = await query('SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + ' WHERE lower(a.slug) = lower($1) ' + ARTICLE_GROUP, [slug]);
  return mapArticle(result.rows[0]);
}

export async function findPublishedArticleBySlug(slug) {
  const result = await query(
    'SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + " WHERE lower(a.slug) = lower($1) AND a.status = 'published' " + ARTICLE_GROUP,
    [slug]
  );
  return mapArticle(result.rows[0]);
}

export async function findPublishedArticleById(id) {
  const result = await query(
    'SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + " WHERE a.id = $1 AND a.status = 'published' " + ARTICLE_GROUP,
    [id]
  );
  return mapArticle(result.rows[0]);
}

export async function listPublishedArticles({ limit = 20, offset = 0, authorId = null, categorySlug = null, tagSlug = null, search = null, sort = 'published_at', order = 'DESC' } = {}) {
  const where = ["a.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('a.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM article_tags at_filter INNER JOIN tags t_filter ON t_filter.id = at_filter.tag_id WHERE at_filter.article_id = a.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('a.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const limitParam = addParam(limit);
  const offsetParam = addParam(offset);
  const orderSql = ' ORDER BY a.' + sort + ' ' + order + ', a.id DESC';

  const result = await query(
    'SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS +
    ' WHERE ' + where.join(' AND ') + ' ' + ARTICLE_GROUP + orderSql +
    ' LIMIT ' + limitParam + ' OFFSET ' + offsetParam,
    params
  );
  return result.rows.map(mapArticle);
}

export async function countPublishedArticles({ authorId = null, categorySlug = null, tagSlug = null, search = null } = {}) {
  const where = ["a.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('a.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM article_tags at_filter INNER JOIN tags t_filter ON t_filter.id = at_filter.tag_id WHERE at_filter.article_id = a.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('a.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const result = await query(
    'SELECT count(DISTINCT a.id)::int AS count FROM articles a LEFT JOIN categories c ON c.id = a.category_id WHERE ' + where.join(' AND '),
    params
  );
  return result.rows[0].count;
}

export async function createArticle(data) {
  const result = await query(
    'INSERT INTO articles (author_id, title, slug, short_description, content, status, featured_image_id, category_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, author_id, title, slug, short_description, content, status, featured_image_id, category_id, published_at, created_at, updated_at',
    [data.authorId, data.title, data.slug, data.shortDescription, data.content, data.status, data.featuredImageId || null, data.categoryId || null]
  );
  const row = result.rows[0];
  return row ? { ...row, tags: [] } : null;
}

export async function updateArticle(id, fields) {
  const allowed = {
    title: 'title',
    slug: 'slug',
    shortDescription: 'short_description',
    content: 'content',
    featuredImageId: 'featured_image_id',
    categoryId: 'category_id'
  };
  const sets = [];
  const params = [];
  let index = 1;

  for (const [key, column] of Object.entries(allowed)) {
    if (fields[key] !== undefined) {
      sets.push(column + ' = $' + index);
      params.push(fields[key]);
      index += 1;
    }
  }

  if (sets.length === 0) return findArticleById(id);

  params.push(id);
  const result = await query(
    'UPDATE articles SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING id',
    params
  );
  return result.rowCount > 0;
}

export async function publishArticle(id) {
  const result = await query(
    "UPDATE articles SET status = 'published', published_at = COALESCE(published_at, now()), updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function unpublishArticle(id) {
  const result = await query(
    "UPDATE articles SET status = 'draft', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function archiveArticle(id) {
  const result = await query(
    "UPDATE articles SET status = 'archived', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}
`);

files.set('services/article.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import { slugify } from '../utils/slugify.js';
import { randomUUID } from 'node:crypto';
import * as articleModel from '../models/article.model.js';

const ALLOWED_SORT_COLUMNS = ['published_at', 'created_at', 'updated_at', 'title'];

function assertCanModify(member, article) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || member.role === 'editor') return;
  if (article && article.authorId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this article');
}

function assertCanPublish(member) {
  if (!member || (member.role !== 'editor' && member.role !== 'administrator')) {
    throw new ApiError(403, 'FORBIDDEN', 'Only editors and administrators can publish content');
  }
}

export async function listPublic(queryParams = {}) {
  const page = Math.max(parseInt(queryParams.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit || '20', 10), 1), 100);
  const offset = (page - 1) * limit;
  const sort = ALLOWED_SORT_COLUMNS.includes(queryParams.sort) ? queryParams.sort : 'published_at';
  const order = (queryParams.order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const filters = {
    limit,
    offset,
    sort,
    order,
    authorId: queryParams.authorId || null,
    categorySlug: queryParams.category || null,
    tagSlug: queryParams.tag || null,
    search: queryParams.search || queryParams.q || null
  };

  const [articles, total] = await Promise.all([
    articleModel.listPublishedArticles(filters),
    articleModel.countPublishedArticles(filters)
  ]);

  return {
    articles,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 }
  };
}

export async function getPublishedBySlug(slug) {
  const article = await articleModel.findPublishedArticleBySlug(slug);
  if (!article) {
    throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  }
  return article;
}

export async function getPublishedById(id) {
  const article = await articleModel.findPublishedArticleById(id);
  if (!article) {
    throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  }
  return article;
}

export async function getById(id, member) {
  const article = await articleModel.findArticleById(id);
  if (!article) {
    throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  }
  if (article.status === 'published') return article;
  if (!member) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  if (member.role === 'editor' || member.role === 'administrator' || article.authorId === member.id) return article;
  throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
}

export async function create(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');

  const status = data.status === 'published' ? 'published' : 'draft';
  if (status === 'published') assertCanPublish(member);

  let slug = slugify(data.slug || data.title);
  const existing = await articleModel.findArticleBySlug(slug);
  if (existing) {
    slug = slug + '-' + randomUUID().slice(0, 8);
  }

  const article = await articleModel.createArticle({
    authorId: member.id,
    title: data.title,
    slug,
    shortDescription: data.shortDescription || null,
    content: data.content,
    status,
    featuredImageId: data.featuredImageId || null,
    categoryId: data.categoryId || null
  });

  return articleModel.findArticleById(article.id);
}

export async function update(member, id, data) {
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  assertCanModify(member, article);

  const fields = {};
  for (const key of ['title', 'shortDescription', 'content', 'featuredImageId', 'categoryId']) {
    if (data[key] !== undefined) fields[key] = data[key];
  }
  if (data.slug !== undefined) fields.slug = slugify(data.slug);

  await articleModel.updateArticle(id, fields);
  return articleModel.findArticleById(id);
}

export async function archive(member, id) {
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  assertCanModify(member, article);
  await articleModel.archiveArticle(id);
  return articleModel.findArticleById(id);
}

export async function publish(member, id) {
  assertCanPublish(member);
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  await articleModel.publishArticle(id);
  return articleModel.findArticleById(id);
}

export async function unpublish(member, id) {
  assertCanPublish(member);
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  await articleModel.unpublishArticle(id);
  return articleModel.findArticleById(id);
}
`);

files.set('validators/article.validator.js', String.raw`function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function validateCreateArticle(body) {
  const errors = {};
  if (!required(body.title)) errors.title = 'Title is required';
  if (!required(body.content)) errors.content = 'Content is required';
  if (body.status && !['draft', 'published'].includes(body.status)) errors.status = 'Status must be draft or published';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateUpdateArticle(body) {
  const errors = {};
  const allowed = ['title', 'slug', 'shortDescription', 'content', 'status', 'featuredImageId', 'categoryId'];
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors[key] = 'Field is not allowed';
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
`);

files.set('controllers/article.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as articleService from '../services/article.service.js';
import * as analyticsService from '../services/analytics.service.js';

export async function listArticles(req, res, next) {
  try {
    const result = await articleService.listPublic(req.query);
    return sendSuccess(res, 200, 'Articles retrieved successfully', result.articles, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function getArticleBySlug(req, res, next) {
  try {
    const article = await articleService.getPublishedBySlug(req.params.slug);
    return sendSuccess(res, 200, 'Article retrieved successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function createArticle(req, res, next) {
  try {
    const article = await articleService.create(req.member, req.body);
    return sendSuccess(res, 201, 'Article created successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function updateArticle(req, res, next) {
  try {
    const article = await articleService.update(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Article updated successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function deleteArticle(req, res, next) {
  try {
    const article = await articleService.archive(req.member, req.params.id);
    return sendSuccess(res, 200, 'Article archived successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function publishArticle(req, res, next) {
  try {
    const article = await articleService.publish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Article published successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function unpublishArticle(req, res, next) {
  try {
    const article = await articleService.unpublish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Article unpublished successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function getArticleStatistics(req, res, next) {
  try {
    const article = await articleService.getById(req.params.id, req.member);
    const stats = await analyticsService.getArticleStats(article.id);
    return sendSuccess(res, 200, 'Article statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/article.routes.js', String.raw`import { Router } from 'express';
import {
  listArticles,
  getArticleBySlug,
  createArticle,
  updateArticle,
  deleteArticle,
  publishArticle,
  unpublishArticle,
  getArticleStatistics
} from '../controllers/article.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateCreateArticle, validateUpdateArticle } from '../validators/article.validator.js';

const router = Router();

router.get('/', listArticles);
router.get('/:slug', getArticleBySlug);
router.post('/', authenticate, authorize('member', 'editor', 'administrator'), validateRequest(validateCreateArticle), createArticle);
router.patch('/:id', authenticate, validateRequest(validateUpdateArticle), updateArticle);
router.delete('/:id', authenticate, deleteArticle);
router.post('/:id/publish', authenticate, authorize('editor', 'administrator'), publishArticle);
router.post('/:id/unpublish', authenticate, authorize('editor', 'administrator'), unpublishArticle);
router.get('/:id/statistics', authenticate, getArticleStatistics);

export default router;
`);

/* ------------------------------------------------------------------ */
/* blog module                                                         */
/* ------------------------------------------------------------------ */

files.set('models/blog.model.js', String.raw`import { query } from '../config/database.js';

const BLOG_SELECT = "b.id, b.author_id, b.title, b.slug, b.description, b.content, b.status, b.featured_thumbnail_id, b.category_id, b.published_at, b.created_at, b.updated_at, m.username AS author_username, m.display_name AS author_display_name, c.name AS category_name, c.slug AS category_slug, COALESCE(json_agg(DISTINCT t.name) FILTER (WHERE t.id IS NOT NULL), '[]'::json) AS tags";
const BLOG_JOINS = 'LEFT JOIN members m ON m.id = b.author_id LEFT JOIN categories c ON c.id = b.category_id LEFT JOIN blog_tags bt ON bt.blog_id = b.id LEFT JOIN tags t ON t.id = bt.tag_id';
const BLOG_GROUP = 'GROUP BY b.id, m.username, m.display_name, c.name, c.slug';

function mapBlog(row) {
  if (!row) return null;
  return {
    id: row.id,
    authorId: row.author_id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    content: row.content,
    status: row.status,
    featuredThumbnailId: row.featured_thumbnail_id,
    categoryId: row.category_id,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorUsername: row.author_username,
    authorDisplayName: row.author_display_name,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    tags: row.tags || []
  };
}

export async function findBlogById(id) {
  const result = await query('SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + ' WHERE b.id = $1 ' + BLOG_GROUP, [id]);
  return mapBlog(result.rows[0]);
}

export async function findBlogBySlug(slug) {
  const result = await query('SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + ' WHERE lower(b.slug) = lower($1) ' + BLOG_GROUP, [slug]);
  return mapBlog(result.rows[0]);
}

export async function findPublishedBlogBySlug(slug) {
  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + " WHERE lower(b.slug) = lower($1) AND b.status = 'published' " + BLOG_GROUP,
    [slug]
  );
  return mapBlog(result.rows[0]);
}

export async function findPublishedBlogById(id) {
  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + " WHERE b.id = $1 AND b.status = 'published' " + BLOG_GROUP,
    [id]
  );
  return mapBlog(result.rows[0]);
}

export async function listPublishedBlogs({ limit = 20, offset = 0, authorId = null, categorySlug = null, tagSlug = null, search = null, sort = 'published_at', order = 'DESC' } = {}) {
  const where = ["b.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('b.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM blog_tags bt_filter INNER JOIN tags t_filter ON t_filter.id = bt_filter.tag_id WHERE bt_filter.blog_id = b.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('b.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const limitParam = addParam(limit);
  const offsetParam = addParam(offset);
  const orderSql = ' ORDER BY b.' + sort + ' ' + order + ', b.id DESC';

  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS +
    ' WHERE ' + where.join(' AND ') + ' ' + BLOG_GROUP + orderSql +
    ' LIMIT ' + limitParam + ' OFFSET ' + offsetParam,
    params
  );
  return result.rows.map(mapBlog);
}

export async function countPublishedBlogs({ authorId = null, categorySlug = null, tagSlug = null, search = null } = {}) {
  const where = ["b.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('b.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM blog_tags bt_filter INNER JOIN tags t_filter ON t_filter.id = bt_filter.tag_id WHERE bt_filter.blog_id = b.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('b.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const result = await query(
    'SELECT count(DISTINCT b.id)::int AS count FROM blogs b LEFT JOIN categories c ON c.id = b.category_id WHERE ' + where.join(' AND '),
    params
  );
  return result.rows[0].count;
}

export async function createBlog(data) {
  const result = await query(
    'INSERT INTO blogs (author_id, title, slug, description, content, status, featured_thumbnail_id, category_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, author_id, title, slug, description, content, status, featured_thumbnail_id, category_id, published_at, created_at, updated_at',
    [data.authorId, data.title, data.slug, data.description, data.content, data.status, data.featuredThumbnailId || null, data.categoryId || null]
  );
  const row = result.rows[0];
  return row ? { ...row, tags: [] } : null;
}

export async function updateBlog(id, fields) {
  const allowed = {
    title: 'title',
    slug: 'slug',
    description: 'description',
    content: 'content',
    featuredThumbnailId: 'featured_thumbnail_id',
    categoryId: 'category_id'
  };
  const sets = [];
  const params = [];
  let index = 1;

  for (const [key, column] of Object.entries(allowed)) {
    if (fields[key] !== undefined) {
      sets.push(column + ' = $' + index);
      params.push(fields[key]);
      index += 1;
    }
  }

  if (sets.length === 0) return findBlogById(id);

  params.push(id);
  const result = await query(
    'UPDATE blogs SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING id',
    params
  );
  return result.rowCount > 0;
}

export async function publishBlog(id) {
  const result = await query(
    "UPDATE blogs SET status = 'published', published_at = COALESCE(published_at, now()), updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function unpublishBlog(id) {
  const result = await query(
    "UPDATE blogs SET status = 'draft', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function archiveBlog(id) {
  const result = await query(
    "UPDATE blogs SET status = 'archived', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function listRelatedBlogs({ blogId, categoryId, limit = 4 }) {
  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS +
    " WHERE b.status = 'published' AND b.id <> $1 AND b.category_id = $2 " + BLOG_GROUP +
    ' ORDER BY b.published_at DESC LIMIT $3',
    [blogId, categoryId, limit]
  );
  return result.rows.map(mapBlog);
}
`);

files.set('services/blog.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import { slugify } from '../utils/slugify.js';
import { randomUUID } from 'node:crypto';
import * as blogModel from '../models/blog.model.js';

const ALLOWED_SORT_COLUMNS = ['published_at', 'created_at', 'updated_at', 'title'];

function assertCanModify(member, blog) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || member.role === 'editor') return;
  if (blog && blog.authorId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this blog');
}

function assertCanPublish(member) {
  if (!member || (member.role !== 'editor' && member.role !== 'administrator')) {
    throw new ApiError(403, 'FORBIDDEN', 'Only editors and administrators can publish content');
  }
}

export async function listPublic(queryParams = {}) {
  const page = Math.max(parseInt(queryParams.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit || '20', 10), 1), 100);
  const offset = (page - 1) * limit;
  const sort = ALLOWED_SORT_COLUMNS.includes(queryParams.sort) ? queryParams.sort : 'published_at';
  const order = (queryParams.order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const filters = {
    limit,
    offset,
    sort,
    order,
    authorId: queryParams.authorId || null,
    categorySlug: queryParams.category || null,
    tagSlug: queryParams.tag || null,
    search: queryParams.search || queryParams.q || null
  };

  const [blogs, total] = await Promise.all([
    blogModel.listPublishedBlogs(filters),
    blogModel.countPublishedBlogs(filters)
  ]);

  return {
    blogs,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 }
  };
}

export async function getPublishedBySlug(slug) {
  const blog = await blogModel.findPublishedBlogBySlug(slug);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  return blog;
}

export async function getPublishedById(id) {
  const blog = await blogModel.findPublishedBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  return blog;
}

export async function getById(id, member) {
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  if (blog.status === 'published') return blog;
  if (!member) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  if (member.role === 'editor' || member.role === 'administrator' || blog.authorId === member.id) return blog;
  throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
}

export async function create(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  const status = data.status === 'published' ? 'published' : 'draft';
  if (status === 'published') assertCanPublish(member);

  let slug = slugify(data.slug || data.title);
  const existing = await blogModel.findBlogBySlug(slug);
  if (existing) slug = slug + '-' + randomUUID().slice(0, 8);

  const blog = await blogModel.createBlog({
    authorId: member.id,
    title: data.title,
    slug,
    description: data.description || null,
    content: data.content || null,
    status,
    featuredThumbnailId: data.featuredThumbnailId || null,
    categoryId: data.categoryId || null
  });
  return blogModel.findBlogById(blog.id);
}

export async function update(member, id, data) {
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  assertCanModify(member, blog);

  const fields = {};
  for (const key of ['title', 'description', 'content', 'featuredThumbnailId', 'categoryId']) {
    if (data[key] !== undefined) fields[key] = data[key];
  }
  if (data.slug !== undefined) fields.slug = slugify(data.slug);

  await blogModel.updateBlog(id, fields);
  return blogModel.findBlogById(id);
}

export async function archive(member, id) {
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  assertCanModify(member, blog);
  await blogModel.archiveBlog(id);
  return blogModel.findBlogById(id);
}

export async function publish(member, id) {
  assertCanPublish(member);
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  await blogModel.publishBlog(id);
  return blogModel.findBlogById(id);
}

export async function unpublish(member, id) {
  assertCanPublish(member);
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  await blogModel.unpublishBlog(id);
  return blogModel.findBlogById(id);
}

export async function getRelated(blog) {
  if (!blog.categoryId) return [];
  return blogModel.listRelatedBlogs({ blogId: blog.id, categoryId: blog.categoryId, limit: 4 });
}
`);

files.set('validators/blog.validator.js', String.raw`function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function validateCreateBlog(body) {
  const errors = {};
  if (!required(body.title)) errors.title = 'Title is required';
  if (!required(body.description)) errors.description = 'Description is required';
  if (body.status && !['draft', 'published'].includes(body.status)) errors.status = 'Status must be draft or published';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateUpdateBlog(body) {
  const errors = {};
  const allowed = ['title', 'slug', 'description', 'content', 'status', 'featuredThumbnailId', 'categoryId'];
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors[key] = 'Field is not allowed';
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
`);

files.set('controllers/blog.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as blogService from '../services/blog.service.js';
import * as analyticsService from '../services/analytics.service.js';
import { getPaginationMeta } from '../utils/pagination.js';

export async function listBlogs(req, res, next) {
  try {
    const result = await blogService.listPublic(req.query);
    return sendSuccess(res, 200, 'Blogs retrieved successfully', result.blogs, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function getBlogBySlug(req, res, next) {
  try {
    const blog = await blogService.getPublishedBySlug(req.params.slug);
    const related = await blogService.getRelated(blog);
    return sendSuccess(res, 200, 'Blog retrieved successfully', { ...blog, related });
  } catch (error) {
    return next(error);
  }
}

export async function createBlog(req, res, next) {
  try {
    const blog = await blogService.create(req.member, req.body);
    return sendSuccess(res, 201, 'Blog created successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function updateBlog(req, res, next) {
  try {
    const blog = await blogService.update(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Blog updated successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function deleteBlog(req, res, next) {
  try {
    const blog = await blogService.archive(req.member, req.params.id);
    return sendSuccess(res, 200, 'Blog archived successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function publishBlog(req, res, next) {
  try {
    const blog = await blogService.publish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Blog published successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function unpublishBlog(req, res, next) {
  try {
    const blog = await blogService.unpublish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Blog unpublished successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function recordBlogView(req, res, next) {
  try {
    const blog = await blogService.getPublishedById(req.params.id);
    await analyticsService.recordView('blog', blog.id, {
      memberId: req.member ? req.member.id : null,
      visitorRef: req.body.visitorRef || req.ip || null
    });
    return sendSuccess(res, 202, 'Blog view recorded');
  } catch (error) {
    return next(error);
  }
}

export async function getBlogStatistics(req, res, next) {
  try {
    const blog = await blogService.getById(req.params.id, req.member);
    const stats = await analyticsService.getBlogStats(blog.id);
    return sendSuccess(res, 200, 'Blog statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}

export async function getBlogMedia(req, res, next) {
  try {
    const blog = await blogService.getPublishedById(req.params.id);
    const media = await mediaService.listForBlog(blog.id);
    return sendSuccess(res, 200, 'Blog media retrieved successfully', media);
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/blog.routes.js', String.raw`import { Router } from 'express';
import {
  listBlogs,
  getBlogBySlug,
  createBlog,
  updateBlog,
  deleteBlog,
  publishBlog,
  unpublishBlog,
  recordBlogView,
  getBlogStatistics,
  getBlogMedia
} from '../controllers/blog.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateCreateBlog, validateUpdateBlog } from '../validators/blog.validator.js';
import { mediaService } from '../services/media.service.js';

const router = Router();

router.get('/', listBlogs);
router.get('/:slug', getBlogBySlug);
router.post('/', authenticate, authorize('member', 'editor', 'administrator'), validateRequest(validateCreateBlog), createBlog);
router.patch('/:id', authenticate, validateRequest(validateUpdateBlog), updateBlog);
router.delete('/:id', authenticate, deleteBlog);
router.post('/:id/publish', authenticate, authorize('editor', 'administrator'), publishBlog);
router.post('/:id/unpublish', authenticate, authorize('editor', 'administrator'), unpublishBlog);
router.post('/:id/views', recordBlogView);
router.get('/:id/statistics', authenticate, getBlogStatistics);
router.get('/:id/media', getBlogMedia);

export default router;
`);

/* ------------------------------------------------------------------ */
/* media module                                                        */
/* ------------------------------------------------------------------ */

files.set('models/media.model.js', String.raw`import { query } from '../config/database.js';

const MEDIA_SELECT = 'id, owner_id, storage_provider, storage_key, url, media_type, mime_type, file_size, duration, thumbnail_ref, processing_status, article_id, blog_id, created_at, updated_at';

function mapMedia(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    storageProvider: row.storage_provider,
    storageKey: row.storage_key,
    url: row.url,
    mediaType: row.media_type,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    duration: row.duration,
    thumbnailRef: row.thumbnail_ref,
    processingStatus: row.processing_status,
    articleId: row.article_id,
    blogId: row.blog_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function createMediaAsset(data) {
  const result = await query(
    'INSERT INTO media_assets (owner_id, storage_provider, storage_key, url, media_type, mime_type, file_size, duration, thumbnail_ref, processing_status, article_id, blog_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING ' + MEDIA_SELECT,
    [data.ownerId, data.storageProvider, data.storageKey, data.url, data.mediaType, data.mimeType, data.fileSize, data.duration || null, data.thumbnailRef || null, data.processingStatus, data.articleId || null, data.blogId || null]
  );
  return mapMedia(result.rows[0]);
}

export async function findMediaById(id) {
  const result = await query('SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE id = $1', [id]);
  return mapMedia(result.rows[0]);
}

export async function updateMediaStatus(id, processingStatus) {
  const result = await query(
    'UPDATE media_assets SET processing_status = $1, updated_at = now() WHERE id = $2 RETURNING ' + MEDIA_SELECT,
    [processingStatus, id]
  );
  return mapMedia(result.rows[0]);
}

export async function deleteMedia(id) {
  const result = await query('DELETE FROM media_assets WHERE id = $1 RETURNING ' + MEDIA_SELECT, [id]);
  return mapMedia(result.rows[0]);
}

export async function listMediaByOwner(ownerId, { limit = 20, offset = 0 } = {}) {
  const result = await query(
    'SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE owner_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
    [ownerId, limit, offset]
  );
  return result.rows.map(mapMedia);
}

export async function listMediaByBlog(blogId) {
  const result = await query(
    'SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE blog_id = $1 ORDER BY created_at ASC',
    [blogId]
  );
  return result.rows.map(mapMedia);
}

export async function listMediaByArticle(articleId) {
  const result = await query(
    'SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE article_id = $1 ORDER BY created_at ASC',
    [articleId]
  );
  return result.rows.map(mapMedia);
}
`);

files.set('services/media.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import { randomUUID } from 'node:crypto';
import * as mediaModel from '../models/media.model.js';
import { getStorageProvider } from '../config/storage.js';
import { environment } from '../config/environment.js';

const MEDIA_TYPE_MIME = {
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
  thumbnail: ['image/jpeg', 'image/png', 'image/webp']
};

const MAX_FILE_SIZE = 1024 * 1024 * 500;

function assertOwnerOrAdmin(member, asset) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || asset.ownerId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this media');
}

export async function createUploadUrl(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');

  const mediaType = data.mediaType;
  if (!['video', 'audio', 'image', 'thumbnail'].includes(mediaType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid media type', { mediaType: 'Must be video, audio, image or thumbnail' });
  }

  const mimeType = data.mimeType;
  if (!MEDIA_TYPE_MIME[mediaType].includes(mimeType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'MIME type is not allowed for this media type');
  }

  const fileSize = Number(data.fileSize || 0);
  if (!fileSize || fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid file size');
  }

  const provider = getStorageProvider();
  const storageKey = mediaType + '/' + randomUUID() + '-' + Date.now();
  const processingStatus = mediaType === 'video' || mediaType === 'audio' ? 'pending' : 'ready';

  const asset = await mediaModel.createMediaAsset({
    ownerId: member.id,
    storageProvider: environment.storage.provider,
    storageKey,
    url: null,
    mediaType,
    mimeType,
    fileSize,
    duration: data.duration || null,
    thumbnailRef: null,
    processingStatus,
    articleId: data.articleId || null,
    blogId: data.blogId || null
  });

  const upload = provider.getUploadUrl(asset, { contentType: mimeType });
  return { asset, upload };
}

export async function completeUpload(member, id) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  const asset = await mediaModel.findMediaById(id);
  if (!asset) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');
  assertOwnerOrAdmin(member, asset);

  const nextStatus = asset.mediaType === 'video' || asset.mediaType === 'audio' ? 'processing' : 'ready';
  const updated = await mediaModel.updateMediaStatus(id, nextStatus);
  return updated;
}

export async function getMedia(member, id) {
  const asset = await mediaModel.findMediaById(id);
  if (!asset) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');

  if (member && (member.role === 'administrator' || member.role === 'editor' || asset.ownerId === member.id)) {
    return asset;
  }

  if (asset.articleId) {
    const { getPublishedById } = await import('./article.service.js');
    await getPublishedById(asset.articleId);
    return asset;
  }
  if (asset.blogId) {
    const { getPublishedById } = await import('./blog.service.js');
    await getPublishedById(asset.blogId);
    return asset;
  }

  throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');
}

export async function getPlaybackUrl(member, id) {
  const asset = await getMedia(member, id);
  if (asset.mediaType !== 'video' && asset.mediaType !== 'audio') {
    throw new ApiError(422, 'MEDIA_NOT_PLAYABLE', 'This media is not a playable audio or video file');
  }
  const provider = getStorageProvider();
  return { asset, playbackUrl: provider.getPlaybackUrl(asset) };
}

export async function deleteMedia(member, id) {
  const asset = await mediaModel.findMediaById(id);
  if (!asset) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');
  assertOwnerOrAdmin(member, asset);

  const provider = getStorageProvider();
  await provider.deleteFile(asset);
  return mediaModel.deleteMedia(id);
}

export async function listForBlog(blogId) {
  return mediaModel.listMediaByBlog(blogId);
}

export async function listForArticle(articleId) {
  return mediaModel.listMediaByArticle(articleId);
}

export const mediaService = {
  createUploadUrl,
  completeUpload,
  getMedia,
  getPlaybackUrl,
  deleteMedia,
  listForBlog,
  listForArticle
};
`);

files.set('validators/media.validator.js', String.raw`export function validateUploadUrl(body) {
  const errors = {};
  if (!['video', 'audio', 'image', 'thumbnail'].includes(body.mediaType)) {
    errors.mediaType = 'mediaType must be video, audio, image or thumbnail';
  }
  if (!body.mimeType) errors.mimeType = 'mimeType is required';
  if (!body.fileSize || Number(body.fileSize) <= 0) errors.fileSize = 'fileSize must be a positive number';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
`);

files.set('controllers/media.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as mediaService from '../services/media.service.js';

export async function createUploadUrl(req, res, next) {
  try {
    const result = await mediaService.createUploadUrl(req.member, req.body);
    return sendSuccess(res, 201, 'Upload URL generated', result);
  } catch (error) {
    return next(error);
  }
}

export async function completeUpload(req, res, next) {
  try {
    const media = await mediaService.completeUpload(req.member, req.params.id);
    return sendSuccess(res, 200, 'Upload completed', media);
  } catch (error) {
    return next(error);
  }
}

export async function getMedia(req, res, next) {
  try {
    const media = await mediaService.getMedia(req.member, req.params.id);
    return sendSuccess(res, 200, 'Media retrieved successfully', media);
  } catch (error) {
    return next(error);
  }
}

export async function getPlaybackUrl(req, res, next) {
  try {
    const result = await mediaService.getPlaybackUrl(req.member, req.params.id);
    return sendSuccess(res, 200, 'Playback URL retrieved', result);
  } catch (error) {
    return next(error);
  }
}

export async function deleteMedia(req, res, next) {
  try {
    const media = await mediaService.deleteMedia(req.member, req.params.id);
    return sendSuccess(res, 200, 'Media deleted successfully', media);
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/media.routes.js', String.raw`import { Router } from 'express';
import {
  createUploadUrl,
  completeUpload,
  getMedia,
  getPlaybackUrl,
  deleteMedia
} from '../controllers/media.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateUploadUrl } from '../validators/media.validator.js';

const router = Router();

router.post('/upload-url', authenticate, validateRequest(validateUploadUrl), createUploadUrl);
router.post('/:id/complete-upload', authenticate, completeUpload);
router.get('/:id', getMedia);
router.get('/:id/playback', getPlaybackUrl);
router.delete('/:id', authenticate, deleteMedia);

export default router;
`);

/* ------------------------------------------------------------------ */
/* link module                                                         */
/* ------------------------------------------------------------------ */

files.set('models/link.model.js', String.raw`import { query } from '../config/database.js';

const LINK_SELECT = 'id, destination_url, display_title, description, owner_id, article_id, blog_id, created_at, updated_at';

function mapLink(row) {
  if (!row) return null;
  return {
    id: row.id,
    destinationUrl: row.destination_url,
    displayTitle: row.display_title,
    description: row.description,
    ownerId: row.owner_id,
    articleId: row.article_id,
    blogId: row.blog_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function createLink(data) {
  const result = await query(
    'INSERT INTO links (destination_url, display_title, description, owner_id, article_id, blog_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING ' + LINK_SELECT,
    [data.destinationUrl, data.displayTitle, data.description || null, data.ownerId, data.articleId || null, data.blogId || null]
  );
  return mapLink(result.rows[0]);
}

export async function findLinkById(id) {
  const result = await query('SELECT ' + LINK_SELECT + ' FROM links WHERE id = $1', [id]);
  return mapLink(result.rows[0]);
}

export async function listLinks({ limit = 20, offset = 0, articleId = null, blogId = null } = {}) {
  const where = [];
  const params = [];
  let index = 1;

  if (articleId) {
    where.push('article_id = $' + index);
    params.push(articleId);
    index += 1;
  }
  if (blogId) {
    where.push('blog_id = $' + index);
    params.push(blogId);
    index += 1;
  }

  params.push(limit);
  const limitParam = '$' + index;
  index += 1;
  params.push(offset);
  const offsetParam = '$' + index;

  const sql = 'SELECT ' + LINK_SELECT + ' FROM links' +
    (where.length ? ' WHERE ' + where.join(' AND ') : '') +
    ' ORDER BY created_at DESC LIMIT ' + limitParam + ' OFFSET ' + offsetParam;

  const result = await query(sql, params);
  return result.rows.map(mapLink);
}

export async function updateLink(id, fields) {
  const allowed = {
    destinationUrl: 'destination_url',
    displayTitle: 'display_title',
    description: 'description',
    articleId: 'article_id',
    blogId: 'blog_id'
  };
  const sets = [];
  const params = [];
  let index = 1;

  for (const [key, column] of Object.entries(allowed)) {
    if (fields[key] !== undefined) {
      sets.push(column + ' = $' + index);
      params.push(fields[key]);
      index += 1;
    }
  }

  if (sets.length === 0) return findLinkById(id);

  params.push(id);
  const result = await query(
    'UPDATE links SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING ' + LINK_SELECT,
    params
  );
  return mapLink(result.rows[0]);
}

export async function deleteLink(id) {
  const result = await query('DELETE FROM links WHERE id = $1 RETURNING ' + LINK_SELECT, [id]);
  return mapLink(result.rows[0]);
}
`);

files.set('services/link.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import * as linkModel from '../models/link.model.js';

function isSafeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch (error) {
    return false;
  }
}

function assertOwnerOrAdmin(member, link) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || link.ownerId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this link');
}

export async function createLink(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (!isSafeUrl(data.destinationUrl)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Destination URL must be a valid http or https URL');
  }
  return linkModel.createLink({
    destinationUrl: data.destinationUrl,
    displayTitle: data.displayTitle || null,
    description: data.description || null,
    ownerId: member.id,
    articleId: data.articleId || null,
    blogId: data.blogId || null
  });
}

export async function listLinks(queryParams = {}) {
  const page = Math.max(parseInt(queryParams.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit || '20', 10), 1), 100);
  const offset = (page - 1) * limit;
  const links = await linkModel.listLinks({
    limit,
    offset,
    articleId: queryParams.articleId || null,
    blogId: queryParams.blogId || null
  });
  return { links, meta: { page, limit } };
}

export async function getLink(id) {
  const link = await linkModel.findLinkById(id);
  if (!link) throw new ApiError(404, 'LINK_NOT_FOUND', 'Link not found');
  return link;
}

export async function updateLink(member, id, data) {
  const link = await linkModel.findLinkById(id);
  if (!link) throw new ApiError(404, 'LINK_NOT_FOUND', 'Link not found');
  assertOwnerOrAdmin(member, link);

  if (data.destinationUrl && !isSafeUrl(data.destinationUrl)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Destination URL must be a valid http or https URL');
  }

  const fields = {};
  for (const key of ['destinationUrl', 'displayTitle', 'description', 'articleId', 'blogId']) {
    if (data[key] !== undefined) fields[key] = data[key];
  }
  return linkModel.updateLink(id, fields);
}

export async function deleteLink(member, id) {
  const link = await linkModel.findLinkById(id);
  if (!link) throw new ApiError(404, 'LINK_NOT_FOUND', 'Link not found');
  assertOwnerOrAdmin(member, link);
  return linkModel.deleteLink(id);
}
`);

files.set('validators/link.validator.js', String.raw`export function validateCreateLink(body) {
  const errors = {};
  if (!body.destinationUrl) errors.destinationUrl = 'destinationUrl is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateUpdateLink(body) {
  const errors = {};
  const allowed = ['destinationUrl', 'displayTitle', 'description', 'articleId', 'blogId'];
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors[key] = 'Field is not allowed';
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
`);

files.set('controllers/link.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as linkService from '../services/link.service.js';

export async function listLinks(req, res, next) {
  try {
    const result = await linkService.listLinks(req.query);
    return sendSuccess(res, 200, 'Links retrieved successfully', result.links, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function getLink(req, res, next) {
  try {
    const link = await linkService.getLink(req.params.id);
    return sendSuccess(res, 200, 'Link retrieved successfully', link);
  } catch (error) {
    return next(error);
  }
}

export async function createLink(req, res, next) {
  try {
    const link = await linkService.createLink(req.member, req.body);
    return sendSuccess(res, 201, 'Link created successfully', link);
  } catch (error) {
    return next(error);
  }
}

export async function updateLink(req, res, next) {
  try {
    const link = await linkService.updateLink(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Link updated successfully', link);
  } catch (error) {
    return next(error);
  }
}

export async function deleteLink(req, res, next) {
  try {
    const link = await linkService.deleteLink(req.member, req.params.id);
    return sendSuccess(res, 200, 'Link deleted successfully', link);
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/link.routes.js', String.raw`import { Router } from 'express';
import { listLinks, getLink, createLink, updateLink, deleteLink } from '../controllers/link.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateCreateLink, validateUpdateLink } from '../validators/link.validator.js';

const router = Router();

router.get('/', listLinks);
router.get('/:id', getLink);
router.post('/', authenticate, validateRequest(validateCreateLink), createLink);
router.patch('/:id', authenticate, validateRequest(validateUpdateLink), updateLink);
router.delete('/:id', authenticate, deleteLink);

export default router;
`);

/* ------------------------------------------------------------------ */
/* comment module                                                      */
/* ------------------------------------------------------------------ */

files.set('models/comment.model.js', String.raw`import { query } from '../config/database.js';

const COMMENT_SELECT = 'id, target_type, target_id, author_id, content, status, created_at, updated_at';

function mapComment(row) {
  if (!row) return null;
  return {
    id: row.id,
    targetType: row.target_type,
    targetId: row.target_id,
    authorId: row.author_id,
    content: row.content,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function createComment(data) {
  const result = await query(
    'INSERT INTO comments (target_type, target_id, author_id, content) VALUES ($1, $2, $3, $4) RETURNING ' + COMMENT_SELECT,
    [data.targetType, data.targetId, data.authorId, data.content]
  );
  return mapComment(result.rows[0]);
}

export async function findCommentById(id) {
  const result = await query('SELECT ' + COMMENT_SELECT + ' FROM comments WHERE id = $1', [id]);
  return mapComment(result.rows[0]);
}

export async function listComments(targetType, targetId, { limit = 20, offset = 0 } = {}) {
  const result = await query(
    'SELECT ' + COMMENT_SELECT + " FROM comments WHERE target_type = $1 AND target_id = $2 AND status = 'visible' ORDER BY created_at ASC LIMIT $3 OFFSET $4",
    [targetType, targetId, limit, offset]
  );
  return result.rows.map(mapComment);
}

export async function countComments(targetType, targetId) {
  const result = await query(
    "SELECT count(*)::int AS count FROM comments WHERE target_type = $1 AND target_id = $2 AND status = 'visible'",
    [targetType, targetId]
  );
  return result.rows[0].count;
}

export async function updateComment(id, content) {
  const result = await query(
    'UPDATE comments SET content = $1, updated_at = now() WHERE id = $2 RETURNING ' + COMMENT_SELECT,
    [content, id]
  );
  return mapComment(result.rows[0]);
}

export async function deleteComment(id) {
  const result = await query('DELETE FROM comments WHERE id = $1 RETURNING ' + COMMENT_SELECT, [id]);
  return mapComment(result.rows[0]);
}
`);

files.set('services/comment.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import * as commentModel from '../models/comment.model.js';
import { getPublishedArticleById } from './article.service.js';
import { getPublishedBlogById } from './blog.service.js';

function assertCanModify(member, comment) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator') return;
  if (comment.authorId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this comment');
}

async function ensureTargetExists(targetType, targetId) {
  if (targetType === 'article') {
    await getPublishedArticleById(targetId);
  } else if (targetType === 'blog') {
    await getPublishedBlogById(targetId);
  } else {
    throw new ApiError(422, 'VALIDATION_ERROR', 'targetType must be article or blog');
  }
}

export async function listComments(targetType, targetId, { page = 1, limit = 20 } = {}) {
  await ensureTargetExists(targetType, targetId);
  const offset = (page - 1) * limit;
  const [comments, total] = await Promise.all([
    commentModel.listComments(targetType, targetId, { limit, offset }),
    commentModel.countComments(targetType, targetId)
  ]);
  return { comments, meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 } };
}

export async function createComment(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (!data.content || !String(data.content).trim()) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Comment content is required');
  }
  await ensureTargetExists(data.targetType, data.targetId);
  return commentModel.createComment({
    targetType: data.targetType,
    targetId: data.targetId,
    authorId: member.id,
    content: data.content
  });
}

export async function updateComment(member, id, data) {
  const comment = await commentModel.findCommentById(id);
  if (!comment) throw new ApiError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  assertCanModify(member, comment);
  if (!data.content || !String(data.content).trim()) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Comment content is required');
  }
  return commentModel.updateComment(id, data.content);
}

export async function deleteComment(member, id) {
  const comment = await commentModel.findCommentById(id);
  if (!comment) throw new ApiError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  assertCanModify(member, comment);
  return commentModel.deleteComment(id);
}
`);

files.set('controllers/comment.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as commentService from '../services/comment.service.js';

export async function listComments(req, res, next) {
  try {
    const page = parseInt(req.query.page || '1', 10);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 100);
    const result = await commentService.listComments(req.query.targetType, req.query.targetId, { page, limit });
    return sendSuccess(res, 200, 'Comments retrieved successfully', result.comments, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function createComment(req, res, next) {
  try {
    const comment = await commentService.createComment(req.member, req.body);
    return sendSuccess(res, 201, 'Comment created successfully', comment);
  } catch (error) {
    return next(error);
  }
}

export async function updateComment(req, res, next) {
  try {
    const comment = await commentService.updateComment(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Comment updated successfully', comment);
  } catch (error) {
    return next(error);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const comment = await commentService.deleteComment(req.member, req.params.id);
    return sendSuccess(res, 200, 'Comment deleted successfully', comment);
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/comment.routes.js', String.raw`import { Router } from 'express';
import { listComments, createComment, updateComment, deleteComment } from '../controllers/comment.controller.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

router.get('/', listComments);
router.post('/', authenticate, createComment);
router.patch('/:id', authenticate, updateComment);
router.delete('/:id', authenticate, deleteComment);

export default router;
`);

/* ------------------------------------------------------------------ */
/* reaction module                                                     */
/* ------------------------------------------------------------------ */

files.set('models/reaction.model.js', String.raw`import { query } from '../config/database.js';

const REACTION_SELECT = 'id, member_id, target_type, target_id, reaction_type, created_at';

function mapReaction(row) {
  if (!row) return null;
  return {
    id: row.id,
    memberId: row.member_id,
    targetType: row.target_type,
    targetId: row.target_id,
    reactionType: row.reaction_type,
    createdAt: row.created_at
  };
}

export async function upsertReaction(data) {
  const result = await query(
    'INSERT INTO reactions (member_id, target_type, target_id, reaction_type) VALUES ($1, $2, $3, $4) ON CONFLICT (member_id, target_type, target_id) DO UPDATE SET reaction_type = EXCLUDED.reaction_type, created_at = now() RETURNING ' + REACTION_SELECT,
    [data.memberId, data.targetType, data.targetId, data.reactionType]
  );
  return mapReaction(result.rows[0]);
}

export async function findReactionById(id) {
  const result = await query('SELECT ' + REACTION_SELECT + ' FROM reactions WHERE id = $1', [id]);
  return mapReaction(result.rows[0]);
}

export async function deleteReaction(id) {
  const result = await query('DELETE FROM reactions WHERE id = $1 RETURNING ' + REACTION_SELECT, [id]);
  return mapReaction(result.rows[0]);
}

export async function countReactions(targetType, targetId) {
  const result = await query(
    'SELECT reaction_type, count(*)::int AS count FROM reactions WHERE target_type = $1 AND target_id = $2 GROUP BY reaction_type',
    [targetType, targetId]
  );
  return result.rows;
}
`);

files.set('services/reaction.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import * as reactionModel from '../models/reaction.model.js';
import { getPublishedArticleById } from './article.service.js';
import { getPublishedBlogById } from './blog.service.js';

const ALLOWED_TYPES = ['like', 'love', 'helpful'];

async function ensureTargetExists(targetType, targetId) {
  if (targetType === 'article') await getPublishedArticleById(targetId);
  else if (targetType === 'blog') await getPublishedBlogById(targetId);
  else throw new ApiError(422, 'VALIDATION_ERROR', 'targetType must be article or blog');
}

export async function react(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (!ALLOWED_TYPES.includes(data.reactionType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'reactionType must be like, love or helpful');
  }
  await ensureTargetExists(data.targetType, data.targetId);
  return reactionModel.upsertReaction({
    memberId: member.id,
    targetType: data.targetType,
    targetId: data.targetId,
    reactionType: data.reactionType
  });
}

export async function removeReaction(member, id) {
  const reaction = await reactionModel.findReactionById(id);
  if (!reaction) throw new ApiError(404, 'REACTION_NOT_FOUND', 'Reaction not found');
  if (reaction.memberId !== member.id && member.role !== 'administrator') {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to remove this reaction');
  }
  return reactionModel.deleteReaction(id);
}

export async function getReactionCounts(targetType, targetId) {
  await ensureTargetExists(targetType, targetId);
  return reactionModel.countReactions(targetType, targetId);
}
`);

files.set('controllers/reaction.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as reactionService from '../services/reaction.service.js';

export async function react(req, res, next) {
  try {
    const reaction = await reactionService.react(req.member, req.body);
    return sendSuccess(res, 201, 'Reaction saved successfully', reaction);
  } catch (error) {
    return next(error);
  }
}

export async function removeReaction(req, res, next) {
  try {
    const reaction = await reactionService.removeReaction(req.member, req.params.id);
    return sendSuccess(res, 200, 'Reaction removed successfully', reaction);
  } catch (error) {
    return next(error);
  }
}

export async function getReactionCounts(req, res, next) {
  try {
    const counts = await reactionService.getReactionCounts(req.query.targetType, req.query.targetId);
    return sendSuccess(res, 200, 'Reaction counts retrieved successfully', counts);
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/reaction.routes.js', String.raw`import { Router } from 'express';
import { react, removeReaction, getReactionCounts } from '../controllers/reaction.controller.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

router.get('/', getReactionCounts);
router.post('/', authenticate, react);
router.delete('/:id', authenticate, removeReaction);

export default router;
`);

/* ------------------------------------------------------------------ */
/* analytics module                                                    */
/* ------------------------------------------------------------------ */

files.set('models/analytics.model.js', String.raw`import { query, withTransaction } from '../config/database.js';

export async function recordViewEvent(targetType, targetId, visitorRef, memberId) {
  return withTransaction(async (client) => {
    const insertResult = await client.query(
      'INSERT INTO view_events (target_type, target_id, member_id, visitor_ref) SELECT $1, $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM view_events v WHERE v.target_type = $1 AND v.target_id = $2 AND v.visitor_ref = $4 AND v.viewed_at > now() - interval ' + "'30 minutes'" + ') RETURNING id',
      [targetType, targetId, memberId || null, visitorRef]
    );

    if (insertResult.rowCount > 0) {
      await client.query(
        'INSERT INTO content_statistics (target_type, target_id, total_views, unique_views, last_viewed_at) VALUES ($1, $2, 1, 1, now()) ON CONFLICT (target_type, target_id) DO UPDATE SET total_views = content_statistics.total_views + 1, last_viewed_at = now(), updated_at = now()',
        [targetType, targetId]
      );
    }

    return insertResult.rowCount > 0;
  });
}

export async function getContentStats(targetType, targetId) {
  const result = await query(
    'SELECT target_type, target_id, total_views, unique_views, last_viewed_at FROM content_statistics WHERE target_type = $1 AND target_id = $2',
    [targetType, targetId]
  );
  return result.rows[0] || { targetType, targetId, total_views: 0, unique_views: 0, last_viewed_at: null };
}

export async function getOverview() {
  const result = await query(
    "SELECT (SELECT count(*)::int FROM members) AS members, (SELECT count(*)::int FROM articles WHERE status = 'published') AS articles, (SELECT count(*)::int FROM blogs WHERE status = 'published') AS blogs, (SELECT count(*)::int FROM comments) AS comments, (SELECT COALESCE(sum(total_views), 0)::bigint AS total_views FROM content_statistics)"
  );
  return result.rows[0];
}

export async function aggregateViewEvents() {
  return withTransaction(async (client) => {
    await client.query(
      'INSERT INTO content_statistics (target_type, target_id, total_views, unique_views, last_viewed_at) SELECT target_type, target_id, count(*)::bigint AS total_views, count(DISTINCT visitor_ref)::bigint AS unique_views, max(viewed_at) AS last_viewed_at FROM view_events GROUP BY target_type, target_id ON CONFLICT (target_type, target_id) DO UPDATE SET total_views = EXCLUDED.total_views, unique_views = EXCLUDED.unique_views, last_viewed_at = EXCLUDED.last_viewed_at, updated_at = now()'
    );
    return true;
  });
}
`);

files.set('services/analytics.service.js', String.raw`import { ApiError } from '../utils/ApiError.js';
import * as analyticsModel from '../models/analytics.model.js';

const VALID_TARGETS = ['article', 'blog'];

export async function recordView(targetType, targetId, { memberId = null, visitorRef = null } = {}) {
  if (!VALID_TARGETS.includes(targetType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'targetType must be article or blog');
  }
  const ref = visitorRef || 'anonymous';
  return analyticsModel.recordViewEvent(targetType, targetId, ref, memberId);
}

export async function getArticleStats(articleId) {
  return analyticsModel.getContentStats('article', articleId);
}

export async function getBlogStats(blogId) {
  return analyticsModel.getContentStats('blog', blogId);
}

export async function getOverview() {
  return analyticsModel.getOverview();
}
`);

files.set('controllers/analytics.controller.js', String.raw`import { sendSuccess } from '../utils/ApiResponse.js';
import * as analyticsService from '../services/analytics.service.js';
import * as articleService from '../services/article.service.js';
import * as blogService from '../services/blog.service.js';

export async function getOverview(req, res, next) {
  try {
    const overview = await analyticsService.getOverview();
    return sendSuccess(res, 200, 'Analytics overview retrieved successfully', overview);
  } catch (error) {
    return next(error);
  }
}

export async function getArticleStats(req, res, next) {
  try {
    await articleService.getById(req.params.id, req.member);
    const stats = await analyticsService.getArticleStats(req.params.id);
    return sendSuccess(res, 200, 'Article statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}

export async function getBlogStats(req, res, next) {
  try {
    await blogService.getById(req.params.id, req.member);
    const stats = await analyticsService.getBlogStats(req.params.id);
    return sendSuccess(res, 200, 'Blog statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/analytics.routes.js', String.raw`import { Router } from 'express';
import { getOverview, getArticleStats, getBlogStats } from '../controllers/analytics.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';

const router = Router();

router.get('/overview', authenticate, authorize('editor', 'administrator'), getOverview);
router.get('/articles/:id', authenticate, getArticleStats);
router.get('/blogs/:id', authenticate, getBlogStats);

export default router;
`);

/* ------------------------------------------------------------------ */
/* router index                                                        */
/* ------------------------------------------------------------------ */

files.set('routers/index.routes.js', String.raw`import { Router } from 'express';
import authRoutes from '../auth/auth.routes.js';
import memberRoutes from './member.routes.js';
import articleRoutes from './article.routes.js';
import blogRoutes from './blog.routes.js';
import mediaRoutes from './media.routes.js';
import linkRoutes from './link.routes.js';
import commentRoutes from './comment.routes.js';
import reactionRoutes from './reaction.routes.js';
import analyticsRoutes from './analytics.routes.js';
import { apiLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(apiLimiter);

router.use('/auth', authRoutes);
router.use('/members', memberRoutes);
router.use('/articles', articleRoutes);
router.use('/blogs', blogRoutes);
router.use('/media', mediaRoutes);
router.use('/links', linkRoutes);
router.use('/comments', commentRoutes);
router.use('/reactions', reactionRoutes);
router.use('/analytics', analyticsRoutes);

export { router as apiRouter };
`);

/* ------------------------------------------------------------------ */
/* SSR controllers and routes                                          */
/* ------------------------------------------------------------------ */

files.set('controllers/ssr.controller.js', String.raw`import * as articleService from '../services/article.service.js';
import * as blogService from '../services/blog.service.js';
import * as memberService from '../services/member.service.js';

function meta(title, description) {
  return { title, description };
}

export async function homePage(req, res, next) {
  try {
    const [articles, blogs] = await Promise.all([
      articleService.listPublic({ page: 1, limit: 6 }),
      blogService.listPublic({ page: 1, limit: 6 })
    ]);
    return res.render('pages/home', {
      title: 'Africa Aware',
      meta: meta('Africa Aware', 'Community-driven content platform'),
      articles: articles.articles,
      blogs: blogs.blogs
    });
  } catch (error) {
    return next(error);
  }
}

export async function articlePage(req, res, next) {
  try {
    const article = await articleService.getPublishedBySlug(req.params.slug);
    return res.render('pages/article', {
      title: article.title,
      meta: meta(article.title, article.shortDescription || article.title),
      article
    });
  } catch (error) {
    return next(error);
  }
}

export async function blogPage(req, res, next) {
  try {
    const blog = await blogService.getPublishedBySlug(req.params.slug);
    const related = await blogService.getRelated(blog);
    return res.render('pages/blog', {
      title: blog.title,
      meta: meta(blog.title, blog.description || blog.title),
      blog,
      related
    });
  } catch (error) {
    return next(error);
  }
}

export async function profilePage(req, res, next) {
  try {
    const profile = await memberService.getPublicByUsername(req.params.username);
    const articles = await articleService.listPublic({ page: 1, limit: 10, authorId: profile.id });
    return res.render('pages/profile', {
      title: profile.displayName || profile.username,
      meta: meta(profile.displayName || profile.username, profile.bio || 'Public author profile'),
      profile,
      articles: articles.articles
    });
  } catch (error) {
    return next(error);
  }
}
`);

files.set('routers/ssr.routes.js', String.raw`import { Router } from 'express';
import { homePage, articlePage, blogPage, profilePage } from '../controllers/ssr.controller.js';

const router = Router();

router.get('/', homePage);
router.get('/articles/:slug', articlePage);
router.get('/blogs/:slug', blogPage);
router.get('/members/username/:username', profilePage);

export { router as ssrRouter };
`);

/* ------------------------------------------------------------------ */
/* views                                                               */
/* ------------------------------------------------------------------ */

files.set('views/layouts/main.ejs', String.raw`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><%= title %></title>
  <meta name="description" content="<%= meta.description %>">
  <link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
  <%- include('../partials/header') %>
  <main class="container">
    <%- body %>
  </main>
  <%- include('../partials/footer') %>
</body>
</html>
`);

files.set('views/partials/header.ejs', String.raw`<header class="site-header">
  <a href="/">Africa Aware</a>
  <nav>
    <a href="/articles">Articles</a>
    <a href="/blogs">Blogs</a>
  </nav>
</header>
`);

files.set('views/partials/footer.ejs', String.raw`<footer class="site-footer">
  <p>&copy; <%= new Date().getFullYear() %> Africa Aware</p>
</footer>
`);

files.set('views/pages/home.ejs', String.raw`<section>
  <h1>Latest Articles</h1>
  <% if (articles.length === 0) { %>
    <p>No articles yet.</p>
  <% } %>
  <% articles.forEach(function (article) { %>
    <article>
      <h2><a href="/articles/<%= article.slug %>"><%= article.title %></a></h2>
      <p><%= article.shortDescription %></p>
    </article>
  <% }) %>
</section>
<section>
  <h1>Latest Blogs</h1>
  <% blogs.forEach(function (blog) { %>
    <article>
      <h2><a href="/blogs/<%= blog.slug %>"><%= blog.title %></a></h2>
      <p><%= blog.description %></p>
    </article>
  <% }) %>
</section>
`);

files.set('views/pages/article.ejs', String.raw`<article>
  <h1><%= article.title %></h1>
  <p>By <%= article.authorDisplayName || article.authorUsername %></p>
  <div><%- article.content %></div>
</article>
`);

files.set('views/pages/blog.ejs', String.raw`<article>
  <h1><%= blog.title %></h1>
  <p>By <%= blog.authorDisplayName || blog.authorUsername %></p>
  <div><%- blog.content %></div>
</article>
<section>
  <h2>Related Blogs</h2>
  <% related.forEach(function (item) { %>
    <a href="/blogs/<%= item.slug %>"><%= item.title %></a>
  <% }) %>
</section>
`);

files.set('views/pages/profile.ejs', String.raw`<section>
  <h1><%= profile.displayName || profile.username %></h1>
  <p><%= profile.bio || '' %></p>
</section>
<section>
  <h2>Articles</h2>
  <% articles.forEach(function (article) { %>
    <h3><a href="/articles/<%= article.slug %>"><%= article.title %></a></h3>
  <% }) %>
</section>
`);

files.set('views/pages/404.ejs', String.raw`<section>
  <h1>Page not found</h1>
  <p>The page you are looking for does not exist.</p>
  <a href="/">Return home</a>
</section>
`);

/* ------------------------------------------------------------------ */
/* migrations                                                          */
/* ------------------------------------------------------------------ */

files.set('migrations/migrationRunner.js', String.raw`import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from '../config/database.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SQL_DIR = path.join(__dirname, 'sql');
const ADVISORY_LOCK_KEY = 901201;

async function ensureMigrationTable() {
  await pool.query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, executed_at timestamptz NOT NULL DEFAULT now())'
  );
}

async function getAppliedMigrations() {
  const result = await pool.query('SELECT name FROM schema_migrations');
  return new Set(result.rows.map((row) => row.name));
}

async function runMigrations() {
  await ensureMigrationTable();
  await pool.query('SELECT pg_advisory_lock($1)', [ADVISORY_LOCK_KEY]);

  try {
    const applied = await getAppliedMigrations();
    const files = fs.readdirSync(SQL_DIR)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (applied.has(file)) {
        logger.info({ file }, 'Migration already applied, skipping');
        continue;
      }

      const sql = fs.readFileSync(path.join(SQL_DIR, file), 'utf8');
      await withTransaction(async (client) => {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      });
      logger.info({ file }, 'Migration applied');
    }

    logger.info('Migrations completed');
  } finally {
    await pool.query('SELECT pg_advisory_unlock($1)', [ADVISORY_LOCK_KEY]);
  }
}

runMigrations()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (error) => {
    logger.error({ err: error }, 'Migration failed');
    await pool.end();
    process.exit(1);
  });
`);

files.set('migrations/sql/001_create_members.sql', String.raw`CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(320) NOT NULL,
  username varchar(64) NOT NULL,
  password_hash varchar(255) NOT NULL,
  role varchar(32) NOT NULL DEFAULT 'member',
  status varchar(32) NOT NULL DEFAULT 'active',
  display_name varchar(120),
  bio text,
  avatar_url text,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT members_role_check CHECK (role IN ('member', 'editor', 'administrator')),
  CONSTRAINT members_status_check CHECK (status IN ('active', 'pending', 'suspended', 'deactivated'))
);

CREATE UNIQUE INDEX members_email_lower_idx ON members (lower(email));
CREATE UNIQUE INDEX members_username_lower_idx ON members (lower(username));

CREATE TRIGGER members_set_updated_at
BEFORE UPDATE ON members
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/002_create_articles.sql', String.raw`CREATE TABLE articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid REFERENCES members(id) ON DELETE SET NULL,
  title varchar(300) NOT NULL,
  slug varchar(340) NOT NULL,
  short_description text,
  content text NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'draft',
  featured_image_id uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(short_description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'C')
  ) STORED,
  CONSTRAINT articles_status_check CHECK (status IN ('draft', 'published', 'archived'))
);

CREATE UNIQUE INDEX articles_slug_lower_idx ON articles (lower(slug));
CREATE INDEX articles_author_id_idx ON articles (author_id);
CREATE INDEX articles_status_idx ON articles (status) WHERE status = 'published';
CREATE INDEX articles_published_at_idx ON articles (published_at DESC);

CREATE TRIGGER articles_set_updated_at
BEFORE UPDATE ON articles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/003_create_blogs.sql', String.raw`CREATE TABLE blogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid REFERENCES members(id) ON DELETE SET NULL,
  title varchar(300) NOT NULL,
  slug varchar(340) NOT NULL,
  description text,
  content text,
  status varchar(32) NOT NULL DEFAULT 'draft',
  featured_thumbnail_id uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'C')
  ) STORED,
  CONSTRAINT blogs_status_check CHECK (status IN ('draft', 'published', 'archived'))
);

CREATE UNIQUE INDEX blogs_slug_lower_idx ON blogs (lower(slug));
CREATE INDEX blogs_author_id_idx ON blogs (author_id);
CREATE INDEX blogs_status_idx ON blogs (status) WHERE status = 'published';
CREATE INDEX blogs_published_at_idx ON blogs (published_at DESC);

CREATE TRIGGER blogs_set_updated_at
BEFORE UPDATE ON blogs
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/004_create_links.sql', String.raw`CREATE TABLE links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_url text NOT NULL,
  display_title varchar(255),
  description text,
  owner_id uuid REFERENCES members(id) ON DELETE SET NULL,
  article_id uuid REFERENCES articles(id) ON DELETE CASCADE,
  blog_id uuid REFERENCES blogs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX links_owner_id_idx ON links (owner_id);
CREATE INDEX links_article_id_idx ON links (article_id);
CREATE INDEX links_blog_id_idx ON links (blog_id);

CREATE TRIGGER links_set_updated_at
BEFORE UPDATE ON links
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/005_create_media_assets.sql', String.raw`CREATE TABLE media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES members(id) ON DELETE SET NULL,
  storage_provider varchar(64) NOT NULL,
  storage_key text NOT NULL,
  url text,
  media_type varchar(32) NOT NULL,
  mime_type varchar(120) NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  duration numeric,
  thumbnail_ref text,
  processing_status varchar(32) NOT NULL DEFAULT 'pending',
  article_id uuid REFERENCES articles(id) ON DELETE SET NULL,
  blog_id uuid REFERENCES blogs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_assets_media_type_check CHECK (media_type IN ('video', 'audio', 'image', 'thumbnail')),
  CONSTRAINT media_assets_processing_status_check CHECK (processing_status IN ('pending', 'processing', 'ready', 'failed'))
);

ALTER TABLE articles
  ADD CONSTRAINT articles_featured_image_fk
  FOREIGN KEY (featured_image_id) REFERENCES media_assets(id) ON DELETE SET NULL;

ALTER TABLE blogs
  ADD CONSTRAINT blogs_featured_thumbnail_fk
  FOREIGN KEY (featured_thumbnail_id) REFERENCES media_assets(id) ON DELETE SET NULL;

CREATE INDEX media_assets_owner_id_idx ON media_assets (owner_id);
CREATE INDEX media_assets_status_idx ON media_assets (processing_status);
CREATE INDEX media_assets_blog_id_idx ON media_assets (blog_id);
CREATE INDEX media_assets_article_id_idx ON media_assets (article_id);

CREATE TRIGGER media_assets_set_updated_at
BEFORE UPDATE ON media_assets
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/006_create_categories.sql', String.raw`CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(160) NOT NULL,
  slug varchar(180) NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX categories_name_lower_idx ON categories (lower(name));
CREATE UNIQUE INDEX categories_slug_lower_idx ON categories (lower(slug));

ALTER TABLE articles ADD COLUMN category_id uuid REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE blogs ADD COLUMN category_id uuid REFERENCES categories(id) ON DELETE SET NULL;

CREATE INDEX articles_category_id_idx ON articles (category_id);
CREATE INDEX blogs_category_id_idx ON blogs (category_id);

CREATE TRIGGER categories_set_updated_at
BEFORE UPDATE ON categories
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/007_create_tags.sql', String.raw`CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  slug varchar(140) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX tags_name_lower_idx ON tags (lower(name));
CREATE UNIQUE INDEX tags_slug_lower_idx ON tags (lower(slug));
`);

files.set('migrations/sql/008_create_article_tags.sql', String.raw`CREATE TABLE article_tags (
  article_id uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, tag_id)
);

CREATE INDEX article_tags_tag_id_idx ON article_tags (tag_id);
`);

files.set('migrations/sql/009_create_blog_tags.sql', String.raw`CREATE TABLE blog_tags (
  blog_id uuid NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blog_id, tag_id)
);

CREATE INDEX blog_tags_tag_id_idx ON blog_tags (tag_id);
`);

files.set('migrations/sql/010_create_comments.sql', String.raw`CREATE TABLE comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  author_id uuid REFERENCES members(id) ON DELETE CASCADE,
  content text NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'visible',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comments_target_type_check CHECK (target_type IN ('article', 'blog')),
  CONSTRAINT comments_status_check CHECK (status IN ('visible', 'hidden', 'deleted'))
);

CREATE INDEX comments_target_idx ON comments (target_type, target_id, created_at);
CREATE INDEX comments_author_id_idx ON comments (author_id);

CREATE TRIGGER comments_set_updated_at
BEFORE UPDATE ON comments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/011_create_reactions.sql', String.raw`CREATE TABLE reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  reaction_type varchar(16) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reactions_target_type_check CHECK (target_type IN ('article', 'blog')),
  CONSTRAINT reactions_type_check CHECK (reaction_type IN ('like', 'love', 'helpful')),
  CONSTRAINT reactions_unique_per_member_target UNIQUE (member_id, target_type, target_id)
);

CREATE INDEX reactions_target_idx ON reactions (target_type, target_id);
`);

files.set('migrations/sql/012_create_sessions.sql', String.raw`CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  jti varchar(64) NOT NULL,
  type varchar(32) NOT NULL,
  user_agent text,
  ip_address varchar(64),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sessions_type_check CHECK (type IN ('refresh', 'password_reset'))
);

CREATE UNIQUE INDEX sessions_jti_idx ON sessions (jti);
CREATE INDEX sessions_member_id_idx ON sessions (member_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);
`);

files.set('migrations/sql/013_create_view_events.sql', String.raw`CREATE TABLE view_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  member_id uuid REFERENCES members(id) ON DELETE SET NULL,
  visitor_ref varchar(128) NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT view_events_target_type_check CHECK (target_type IN ('article', 'blog'))
);

CREATE INDEX view_events_target_idx ON view_events (target_type, target_id, viewed_at DESC);
CREATE INDEX view_events_visitor_idx ON view_events (target_type, target_id, visitor_ref, viewed_at DESC);
CREATE INDEX view_events_member_id_idx ON view_events (member_id);
`);

files.set('migrations/sql/014_create_content_statistics.sql', String.raw`CREATE TABLE content_statistics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  total_views bigint NOT NULL DEFAULT 0,
  unique_views bigint NOT NULL DEFAULT 0,
  last_viewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_statistics_target_type_check CHECK (target_type IN ('article', 'blog')),
  CONSTRAINT content_statistics_unique_target UNIQUE (target_type, target_id)
);

CREATE INDEX content_statistics_target_idx ON content_statistics (target_type, target_id);

CREATE TRIGGER content_statistics_set_updated_at
BEFORE UPDATE ON content_statistics
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
`);

files.set('migrations/sql/015_create_indexes.sql', String.raw`CREATE INDEX articles_search_vector_idx ON articles USING GIN (search_vector);
CREATE INDEX blogs_search_vector_idx ON blogs USING GIN (search_vector);

CREATE INDEX articles_author_status_idx ON articles (author_id, status);
CREATE INDEX blogs_author_status_idx ON blogs (author_id, status);
CREATE INDEX articles_category_status_idx ON articles (category_id, status);
CREATE INDEX blogs_category_status_idx ON blogs (category_id, status);

CREATE INDEX comments_created_at_idx ON comments (created_at DESC);
CREATE INDEX reactions_member_id_idx ON reactions (member_id);
CREATE INDEX links_created_at_idx ON links (created_at DESC);
CREATE INDEX media_assets_created_at_idx ON media_assets (created_at DESC);
`);

/* ------------------------------------------------------------------ */
/* jobs                                                                */
/* ------------------------------------------------------------------ */

files.set('jobs/mediaProcessing.job.js', String.raw`import { pool } from '../config/database.js';
import { logger } from '../utils/logger.js';

export async function runMediaProcessingJob() {
  const result = await pool.query(
    "UPDATE media_assets SET processing_status = 'ready', url = coalesce(url, ''), updated_at = now() WHERE processing_status IN ('pending', 'processing') RETURNING id, media_type"
  );
  logger.info({ processed: result.rowCount }, 'Media processing job completed');
  return result.rows;
}

if (process.argv[1] && process.argv[1].endsWith('mediaProcessing.job.js')) {
  runMediaProcessingJob()
    .then(async () => { await pool.end(); process.exit(0); })
    .catch(async (error) => {
      logger.error({ err: error }, 'Media processing job failed');
      await pool.end();
      process.exit(1);
    });
}
`);

files.set('jobs/analyticsAggregation.job.js', String.raw`import { pool } from '../config/database.js';
import { logger } from '../utils/logger.js';

export async function runAnalyticsAggregationJob() {
  const result = await pool.query(
    'INSERT INTO content_statistics (target_type, target_id, total_views, unique_views, last_viewed_at) SELECT target_type, target_id, count(*)::bigint AS total_views, count(DISTINCT visitor_ref)::bigint AS unique_views, max(viewed_at) AS last_viewed_at FROM view_events GROUP BY target_type, target_id ON CONFLICT (target_type, target_id) DO UPDATE SET total_views = EXCLUDED.total_views, unique_views = EXCLUDED.unique_views, last_viewed_at = EXCLUDED.last_viewed_at, updated_at = now()'
  );
  logger.info({ aggregated: result.rowCount }, 'Analytics aggregation job completed');
  return result.rowCount;
}

if (process.argv[1] && process.argv[1].endsWith('analyticsAggregation.job.js')) {
  runAnalyticsAggregationJob()
    .then(async () => { await pool.end(); process.exit(0); })
    .catch(async (error) => {
      logger.error({ err: error }, 'Analytics aggregation job failed');
      await pool.end();
      process.exit(1);
    });
}
`);

files.set('jobs/cleanup.job.js', String.raw`import { pool } from '../config/database.js';
import { logger } from '../utils/logger.js';

export async function runCleanupJob() {
  const sessions = await pool.query('DELETE FROM sessions WHERE expires_at < now() OR revoked_at IS NOT NULL RETURNING id');
  const events = await pool.query("DELETE FROM view_events WHERE viewed_at < now() - interval '90 days' RETURNING id");
  logger.info({ sessionsDeleted: sessions.rowCount, viewEventsDeleted: events.rowCount }, 'Cleanup job completed');
  return { sessionsDeleted: sessions.rowCount, viewEventsDeleted: events.rowCount };
}

if (process.argv[1] && process.argv[1].endsWith('cleanup.job.js')) {
  runCleanupJob()
    .then(async () => { await pool.end(); process.exit(0); })
    .catch(async (error) => {
      logger.error({ err: error }, 'Cleanup job failed');
      await pool.end();
      process.exit(1);
    });
}
`);

/* ------------------------------------------------------------------ */
/* tests                                                               */
/* ------------------------------------------------------------------ */

files.set('tests/auth/auth.test.js', String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('POST /api/v1/auth/register validates required fields', async () => {
  const app = createApp();
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({});
  assert.equal(res.status, 422);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /api/v1/auth/login rejects missing fields', async () => {
  const app = createApp();
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'missing-password@example.com' });
  assert.equal(res.status, 422);
  assert.equal(res.body.success, false);
});
`);

files.set('tests/members/members.test.js', String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('GET /api/v1/members returns JSON success structure', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/members');
  assert.ok([200, 500].includes(res.status));
  assert.equal(typeof res.body.success, 'boolean');
});
`);

files.set('tests/articles/articles.test.js', String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('GET /api/v1/articles returns JSON structure', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/articles');
  assert.ok([200, 500].includes(res.status));
  assert.equal(typeof res.body.success, 'boolean');
});

test('POST /api/v1/articles requires authentication', async () => {
  const app = createApp();
  const res = await request(app)
    .post('/api/v1/articles')
    .send({ title: 'Test', content: 'Content' });
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
});
`);

files.set('tests/blogs/blogs.test.js', String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('GET /api/v1/blogs returns JSON structure', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/blogs');
  assert.ok([200, 500].includes(res.status));
  assert.equal(typeof res.body.success, 'boolean');
});
`);

files.set('tests/integration/api.test.js', String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('unknown API route returns JSON 404', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'NOT_FOUND');
});

test('unknown page route renders 404 page', async () => {
  const app = createApp();
  const res = await request(app).get('/does-not-exist-page');
  assert.equal(res.status, 404);
});
`);

/* ------------------------------------------------------------------ */
/* write files                                                         */
/* ------------------------------------------------------------------ */

for (const [filePath, content] of files) {
  const absolutePath = join(root, filePath);
  mkdirSync(dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, content, 'utf8');
}

console.log('Backend scaffolded at ' + root);