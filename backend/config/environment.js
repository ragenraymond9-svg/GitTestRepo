import dotenv from 'dotenv';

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
