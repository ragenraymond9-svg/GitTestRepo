import { pool } from '../config/database.js';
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
