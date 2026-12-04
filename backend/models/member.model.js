import { query } from '../config/database.js';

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
