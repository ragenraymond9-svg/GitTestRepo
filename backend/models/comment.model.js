import { query } from '../config/database.js';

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
