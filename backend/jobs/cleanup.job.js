import { pool } from '../config/database.js';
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
