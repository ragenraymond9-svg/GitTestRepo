import { query } from '../config/database.js';

const MEDIA_SELECT = 'id, owner_id, storage_provider, storage_key, url, media_type, mime_type, file_size, duration, thumbnail_ref, processing_status, article_id, blog_id, created_at, updated_at';

function mapMedia(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    storageProvider: row.storage_provider,
    storageKey: row.storage_key,
    url: row.url,
    mediaType: row.media_type,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    duration: row.duration,
    thumbnailRef: row.thumbnail_ref,
    processingStatus: row.processing_status,
    articleId: row.article_id,
    blogId: row.blog_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function createMediaAsset(data) {
  const result = await query(
    'INSERT INTO media_assets (owner_id, storage_provider, storage_key, url, media_type, mime_type, file_size, duration, thumbnail_ref, processing_status, article_id, blog_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING ' + MEDIA_SELECT,
    [data.ownerId, data.storageProvider, data.storageKey, data.url, data.mediaType, data.mimeType, data.fileSize, data.duration || null, data.thumbnailRef || null, data.processingStatus, data.articleId || null, data.blogId || null]
  );
  return mapMedia(result.rows[0]);
}

export async function findMediaById(id) {
  const result = await query('SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE id = $1', [id]);
  return mapMedia(result.rows[0]);
}

export async function updateMediaStatus(id, processingStatus) {
  const result = await query(
    'UPDATE media_assets SET processing_status = $1, updated_at = now() WHERE id = $2 RETURNING ' + MEDIA_SELECT,
    [processingStatus, id]
  );
  return mapMedia(result.rows[0]);
}

export async function deleteMedia(id) {
  const result = await query('DELETE FROM media_assets WHERE id = $1 RETURNING ' + MEDIA_SELECT, [id]);
  return mapMedia(result.rows[0]);
}

export async function listMediaByOwner(ownerId, { limit = 20, offset = 0 } = {}) {
  const result = await query(
    'SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE owner_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
    [ownerId, limit, offset]
  );
  return result.rows.map(mapMedia);
}

export async function listMediaByBlog(blogId) {
  const result = await query(
    'SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE blog_id = $1 ORDER BY created_at ASC',
    [blogId]
  );
  return result.rows.map(mapMedia);
}

export async function listMediaByArticle(articleId) {
  const result = await query(
    'SELECT ' + MEDIA_SELECT + ' FROM media_assets WHERE article_id = $1 ORDER BY created_at ASC',
    [articleId]
  );
  return result.rows.map(mapMedia);
}
