import { pool } from '../config/database.js';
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
