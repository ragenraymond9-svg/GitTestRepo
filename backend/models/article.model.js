import { query } from '../config/database.js';

const ARTICLE_SELECT = "a.id, a.author_id, a.title, a.slug, a.short_description, a.content, a.status, a.featured_image_id, a.category_id, a.published_at, a.created_at, a.updated_at, m.username AS author_username, m.display_name AS author_display_name, c.name AS category_name, c.slug AS category_slug, COALESCE(json_agg(DISTINCT t.name) FILTER (WHERE t.id IS NOT NULL), '[]'::json) AS tags";
const ARTICLE_JOINS = 'LEFT JOIN members m ON m.id = a.author_id LEFT JOIN categories c ON c.id = a.category_id LEFT JOIN article_tags at ON at.article_id = a.id LEFT JOIN tags t ON t.id = at.tag_id';
const ARTICLE_GROUP = 'GROUP BY a.id, m.username, m.display_name, c.name, c.slug';

function mapArticle(row) {
  if (!row) return null;
  return {
    id: row.id,
    authorId: row.author_id,
    title: row.title,
    slug: row.slug,
    shortDescription: row.short_description,
    content: row.content,
    status: row.status,
    featuredImageId: row.featured_image_id,
    categoryId: row.category_id,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorUsername: row.author_username,
    authorDisplayName: row.author_display_name,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    tags: row.tags || []
  };
}

export async function findArticleById(id) {
  const result = await query('SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + ' WHERE a.id = $1 ' + ARTICLE_GROUP, [id]);
  return mapArticle(result.rows[0]);
}

export async function findArticleBySlug(slug) {
  const result = await query('SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + ' WHERE lower(a.slug) = lower($1) ' + ARTICLE_GROUP, [slug]);
  return mapArticle(result.rows[0]);
}

export async function findPublishedArticleBySlug(slug) {
  const result = await query(
    'SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + " WHERE lower(a.slug) = lower($1) AND a.status = 'published' " + ARTICLE_GROUP,
    [slug]
  );
  return mapArticle(result.rows[0]);
}

export async function findPublishedArticleById(id) {
  const result = await query(
    'SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS + " WHERE a.id = $1 AND a.status = 'published' " + ARTICLE_GROUP,
    [id]
  );
  return mapArticle(result.rows[0]);
}

export async function listPublishedArticles({ limit = 20, offset = 0, authorId = null, categorySlug = null, tagSlug = null, search = null, sort = 'published_at', order = 'DESC' } = {}) {
  const where = ["a.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('a.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM article_tags at_filter INNER JOIN tags t_filter ON t_filter.id = at_filter.tag_id WHERE at_filter.article_id = a.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('a.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const limitParam = addParam(limit);
  const offsetParam = addParam(offset);
  const orderSql = ' ORDER BY a.' + sort + ' ' + order + ', a.id DESC';

  const result = await query(
    'SELECT ' + ARTICLE_SELECT + ' FROM articles a ' + ARTICLE_JOINS +
    ' WHERE ' + where.join(' AND ') + ' ' + ARTICLE_GROUP + orderSql +
    ' LIMIT ' + limitParam + ' OFFSET ' + offsetParam,
    params
  );
  return result.rows.map(mapArticle);
}

export async function countPublishedArticles({ authorId = null, categorySlug = null, tagSlug = null, search = null } = {}) {
  const where = ["a.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('a.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM article_tags at_filter INNER JOIN tags t_filter ON t_filter.id = at_filter.tag_id WHERE at_filter.article_id = a.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('a.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const result = await query(
    'SELECT count(DISTINCT a.id)::int AS count FROM articles a LEFT JOIN categories c ON c.id = a.category_id WHERE ' + where.join(' AND '),
    params
  );
  return result.rows[0].count;
}

export async function createArticle(data) {
  const result = await query(
    'INSERT INTO articles (author_id, title, slug, short_description, content, status, featured_image_id, category_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, author_id, title, slug, short_description, content, status, featured_image_id, category_id, published_at, created_at, updated_at',
    [data.authorId, data.title, data.slug, data.shortDescription, data.content, data.status, data.featuredImageId || null, data.categoryId || null]
  );
  const row = result.rows[0];
  return row ? { ...row, tags: [] } : null;
}

export async function updateArticle(id, fields) {
  const allowed = {
    title: 'title',
    slug: 'slug',
    shortDescription: 'short_description',
    content: 'content',
    featuredImageId: 'featured_image_id',
    categoryId: 'category_id'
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

  if (sets.length === 0) return findArticleById(id);

  params.push(id);
  const result = await query(
    'UPDATE articles SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING id',
    params
  );
  return result.rowCount > 0;
}

export async function publishArticle(id) {
  const result = await query(
    "UPDATE articles SET status = 'published', published_at = COALESCE(published_at, now()), updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function unpublishArticle(id) {
  const result = await query(
    "UPDATE articles SET status = 'draft', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function archiveArticle(id) {
  const result = await query(
    "UPDATE articles SET status = 'archived', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}
