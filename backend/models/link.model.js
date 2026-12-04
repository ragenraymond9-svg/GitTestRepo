import { query } from '../config/database.js';

const LINK_SELECT = 'id, destination_url, display_title, description, owner_id, article_id, blog_id, created_at, updated_at';

function mapLink(row) {
  if (!row) return null;
  return {
    id: row.id,
    destinationUrl: row.destination_url,
    displayTitle: row.display_title,
    description: row.description,
    ownerId: row.owner_id,
    articleId: row.article_id,
    blogId: row.blog_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function createLink(data) {
  const result = await query(
    'INSERT INTO links (destination_url, display_title, description, owner_id, article_id, blog_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING ' + LINK_SELECT,
    [data.destinationUrl, data.displayTitle, data.description || null, data.ownerId, data.articleId || null, data.blogId || null]
  );
  return mapLink(result.rows[0]);
}

export async function findLinkById(id) {
  const result = await query('SELECT ' + LINK_SELECT + ' FROM links WHERE id = $1', [id]);
  return mapLink(result.rows[0]);
}

export async function listLinks({ limit = 20, offset = 0, articleId = null, blogId = null } = {}) {
  const where = [];
  const params = [];
  let index = 1;

  if (articleId) {
    where.push('article_id = $' + index);
    params.push(articleId);
    index += 1;
  }
  if (blogId) {
    where.push('blog_id = $' + index);
    params.push(blogId);
    index += 1;
  }

  params.push(limit);
  const limitParam = '$' + index;
  index += 1;
  params.push(offset);
  const offsetParam = '$' + index;

  const sql = 'SELECT ' + LINK_SELECT + ' FROM links' +
    (where.length ? ' WHERE ' + where.join(' AND ') : '') +
    ' ORDER BY created_at DESC LIMIT ' + limitParam + ' OFFSET ' + offsetParam;

  const result = await query(sql, params);
  return result.rows.map(mapLink);
}

export async function updateLink(id, fields) {
  const allowed = {
    destinationUrl: 'destination_url',
    displayTitle: 'display_title',
    description: 'description',
    articleId: 'article_id',
    blogId: 'blog_id'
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

  if (sets.length === 0) return findLinkById(id);

  params.push(id);
  const result = await query(
    'UPDATE links SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING ' + LINK_SELECT,
    params
  );
  return mapLink(result.rows[0]);
}

export async function deleteLink(id) {
  const result = await query('DELETE FROM links WHERE id = $1 RETURNING ' + LINK_SELECT, [id]);
  return mapLink(result.rows[0]);
}
