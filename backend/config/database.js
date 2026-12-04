import pg from 'pg';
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
