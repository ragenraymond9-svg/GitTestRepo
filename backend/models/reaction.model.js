import { query } from '../config/database.js';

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
