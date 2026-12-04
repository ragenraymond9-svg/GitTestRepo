import { query, withTransaction } from '../config/database.js';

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
