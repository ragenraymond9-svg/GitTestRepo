import { createApp } from './app.js';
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
