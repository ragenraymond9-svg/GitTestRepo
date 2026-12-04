import { query } from '../config/database.js';

const BLOG_SELECT = "b.id, b.author_id, b.title, b.slug, b.description, b.content, b.status, b.featured_thumbnail_id, b.category_id, b.published_at, b.created_at, b.updated_at, m.username AS author_username, m.display_name AS author_display_name, c.name AS category_name, c.slug AS category_slug, COALESCE(json_agg(DISTINCT t.name) FILTER (WHERE t.id IS NOT NULL), '[]'::json) AS tags";
const BLOG_JOINS = 'LEFT JOIN members m ON m.id = b.author_id LEFT JOIN categories c ON c.id = b.category_id LEFT JOIN blog_tags bt ON bt.blog_id = b.id LEFT JOIN tags t ON t.id = bt.tag_id';
const BLOG_GROUP = 'GROUP BY b.id, m.username, m.display_name, c.name, c.slug';

function mapBlog(row) {
  if (!row) return null;
  return {
    id: row.id,
    authorId: row.author_id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    content: row.content,
    status: row.status,
    featuredThumbnailId: row.featured_thumbnail_id,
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

export async function findBlogById(id) {
  const result = await query('SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + ' WHERE b.id = $1 ' + BLOG_GROUP, [id]);
  return mapBlog(result.rows[0]);
}

export async function findBlogBySlug(slug) {
  const result = await query('SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + ' WHERE lower(b.slug) = lower($1) ' + BLOG_GROUP, [slug]);
  return mapBlog(result.rows[0]);
}

export async function findPublishedBlogBySlug(slug) {
  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + " WHERE lower(b.slug) = lower($1) AND b.status = 'published' " + BLOG_GROUP,
    [slug]
  );
  return mapBlog(result.rows[0]);
}

export async function findPublishedBlogById(id) {
  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS + " WHERE b.id = $1 AND b.status = 'published' " + BLOG_GROUP,
    [id]
  );
  return mapBlog(result.rows[0]);
}

export async function listPublishedBlogs({ limit = 20, offset = 0, authorId = null, categorySlug = null, tagSlug = null, search = null, sort = 'published_at', order = 'DESC' } = {}) {
  const where = ["b.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('b.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM blog_tags bt_filter INNER JOIN tags t_filter ON t_filter.id = bt_filter.tag_id WHERE bt_filter.blog_id = b.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('b.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const limitParam = addParam(limit);
  const offsetParam = addParam(offset);
  const orderSql = ' ORDER BY b.' + sort + ' ' + order + ', b.id DESC';

  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS +
    ' WHERE ' + where.join(' AND ') + ' ' + BLOG_GROUP + orderSql +
    ' LIMIT ' + limitParam + ' OFFSET ' + offsetParam,
    params
  );
  return result.rows.map(mapBlog);
}

export async function countPublishedBlogs({ authorId = null, categorySlug = null, tagSlug = null, search = null } = {}) {
  const where = ["b.status = 'published'"];
  const params = [];
  function addParam(value) {
    params.push(value);
    return '$' + params.length;
  }

  if (authorId) where.push('b.author_id = ' + addParam(authorId));
  if (categorySlug) where.push('c.slug = ' + addParam(categorySlug));
  if (tagSlug) where.push('EXISTS (SELECT 1 FROM blog_tags bt_filter INNER JOIN tags t_filter ON t_filter.id = bt_filter.tag_id WHERE bt_filter.blog_id = b.id AND t_filter.slug = ' + addParam(tagSlug) + ')');
  if (search) where.push('b.search_vector @@ plainto_tsquery(' + addParam(search) + ')');

  const result = await query(
    'SELECT count(DISTINCT b.id)::int AS count FROM blogs b LEFT JOIN categories c ON c.id = b.category_id WHERE ' + where.join(' AND '),
    params
  );
  return result.rows[0].count;
}

export async function createBlog(data) {
  const result = await query(
    'INSERT INTO blogs (author_id, title, slug, description, content, status, featured_thumbnail_id, category_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, author_id, title, slug, description, content, status, featured_thumbnail_id, category_id, published_at, created_at, updated_at',
    [data.authorId, data.title, data.slug, data.description, data.content, data.status, data.featuredThumbnailId || null, data.categoryId || null]
  );
  const row = result.rows[0];
  return row ? { ...row, tags: [] } : null;
}

export async function updateBlog(id, fields) {
  const allowed = {
    title: 'title',
    slug: 'slug',
    description: 'description',
    content: 'content',
    featuredThumbnailId: 'featured_thumbnail_id',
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

  if (sets.length === 0) return findBlogById(id);

  params.push(id);
  const result = await query(
    'UPDATE blogs SET ' + sets.join(', ') + ', updated_at = now() WHERE id = $' + index + ' RETURNING id',
    params
  );
  return result.rowCount > 0;
}

export async function publishBlog(id) {
  const result = await query(
    "UPDATE blogs SET status = 'published', published_at = COALESCE(published_at, now()), updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function unpublishBlog(id) {
  const result = await query(
    "UPDATE blogs SET status = 'draft', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function archiveBlog(id) {
  const result = await query(
    "UPDATE blogs SET status = 'archived', updated_at = now() WHERE id = $1 RETURNING id",
    [id]
  );
  return result.rowCount > 0;
}

export async function listRelatedBlogs({ blogId, categoryId, limit = 4 }) {
  const result = await query(
    'SELECT ' + BLOG_SELECT + ' FROM blogs b ' + BLOG_JOINS +
    " WHERE b.status = 'published' AND b.id <> $1 AND b.category_id = $2 " + BLOG_GROUP +
    ' ORDER BY b.published_at DESC LIMIT $3',
    [blogId, categoryId, limit]
  );
  return result.rows.map(mapBlog);
}
