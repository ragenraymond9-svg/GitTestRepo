import { query } from '../config/database.js';

const MEMBER_SELECT = 'id, email, username, role, status, display_name, bio, avatar_url, settings, created_at, updated_at';

export async function findMemberByEmail(email) {
  const result = await query('SELECT ' + MEMBER_SELECT + ', password_hash FROM members WHERE lower(email) = lower($1)', [email]);
  return result.rows[0] || null;
}

export async function findMemberByUsername(username) {
  const result = await query('SELECT ' + MEMBER_SELECT + ' FROM members WHERE lower(username) = lower($1)', [username]);
  return result.rows[0] || null;
}

export async function findMemberById(id) {
  const result = await query('SELECT ' + MEMBER_SELECT + ', password_hash FROM members WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function createMember({ email, username, passwordHash, displayName }) {
  const result = await query(
    'INSERT INTO members (email, username, password_hash, display_name) VALUES ($1, $2, $3, $4) RETURNING ' + MEMBER_SELECT,
    [email, username, passwordHash, displayName]
  );
  return result.rows[0] || null;
}

export async function updateMemberPassword(id, passwordHash) {
  const result = await query(
    'UPDATE members SET password_hash = $1, updated_at = now() WHERE id = $2 RETURNING id',
    [passwordHash, id]
  );
  return result.rowCount > 0;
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

  if (sets.length === 0) {
    return findMemberById(id);
  }

  params.push(id);
  const result = await query(
    'UPDATE members SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING ' + MEMBER_SELECT,
    params
  );
  return result.rows[0] || null;
}

export async function setMemberStatus(id, status) {
  const result = await query(
    'UPDATE members SET status = $1, updated_at = now() WHERE id = $2 RETURNING id',
    [status, id]
  );
  return result.rowCount > 0;
}

export async function deleteMember(id) {
  const result = await query('DELETE FROM members WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}

export async function createSession({ memberId, jti, type, userAgent, ipAddress, expiresAt }) {
  const result = await query(
    'INSERT INTO sessions (member_id, jti, type, user_agent, ip_address, expires_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, jti, type, expires_at, created_at',
    [memberId, jti, type, userAgent || null, ipAddress || null, expiresAt]
  );
  return result.rows[0] || null;
}

export async function findSessionByJti(jti) {
  const result = await query('SELECT * FROM sessions WHERE jti = $1', [jti]);
  return result.rows[0] || null;
}

export async function revokeSession(jti) {
  const result = await query('UPDATE sessions SET revoked_at = now() WHERE jti = $1 RETURNING id', [jti]);
  return result.rowCount > 0;
}

export async function revokeAllMemberSessions(memberId) {
  const result = await query('UPDATE sessions SET revoked_at = now() WHERE member_id = $1 AND revoked_at IS NULL RETURNING id', [memberId]);
  return result.rowCount;
}

export async function deleteExpiredSessions() {
  const result = await query('DELETE FROM sessions WHERE expires_at < now() RETURNING id');
  return result.rowCount;
}
