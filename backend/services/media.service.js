import { ApiError } from '../utils/ApiError.js';
import { randomUUID } from 'node:crypto';
import * as mediaModel from '../models/media.model.js';
import { getStorageProvider } from '../config/storage.js';
import { environment } from '../config/environment.js';

const MEDIA_TYPE_MIME = {
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
  thumbnail: ['image/jpeg', 'image/png', 'image/webp']
};

const MAX_FILE_SIZE = 1024 * 1024 * 500;

function assertOwnerOrAdmin(member, asset) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || asset.ownerId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this media');
}

export async function createUploadUrl(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');

  const mediaType = data.mediaType;
  if (!['video', 'audio', 'image', 'thumbnail'].includes(mediaType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid media type', { mediaType: 'Must be video, audio, image or thumbnail' });
  }

  const mimeType = data.mimeType;
  if (!MEDIA_TYPE_MIME[mediaType].includes(mimeType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'MIME type is not allowed for this media type');
  }

  const fileSize = Number(data.fileSize || 0);
  if (!fileSize || fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid file size');
  }

  const provider = getStorageProvider();
  const storageKey = mediaType + '/' + randomUUID() + '-' + Date.now();
  const processingStatus = mediaType === 'video' || mediaType === 'audio' ? 'pending' : 'ready';

  const asset = await mediaModel.createMediaAsset({
    ownerId: member.id,
    storageProvider: environment.storage.provider,
    storageKey,
    url: null,
    mediaType,
    mimeType,
    fileSize,
    duration: data.duration || null,
    thumbnailRef: null,
    processingStatus,
    articleId: data.articleId || null,
    blogId: data.blogId || null
  });

  const upload = provider.getUploadUrl(asset, { contentType: mimeType });
  return { asset, upload };
}

export async function completeUpload(member, id) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  const asset = await mediaModel.findMediaById(id);
  if (!asset) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');
  assertOwnerOrAdmin(member, asset);

  const nextStatus = asset.mediaType === 'video' || asset.mediaType === 'audio' ? 'processing' : 'ready';
  const updated = await mediaModel.updateMediaStatus(id, nextStatus);
  return updated;
}

export async function getMedia(member, id) {
  const asset = await mediaModel.findMediaById(id);
  if (!asset) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');

  if (member && (member.role === 'administrator' || member.role === 'editor' || asset.ownerId === member.id)) {
    return asset;
  }

  if (asset.articleId) {
    const { getPublishedById } = await import('./article.service.js');
    await getPublishedById(asset.articleId);
    return asset;
  }
  if (asset.blogId) {
    const { getPublishedById } = await import('./blog.service.js');
    await getPublishedById(asset.blogId);
    return asset;
  }

  throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');
}

export async function getPlaybackUrl(member, id) {
  const asset = await getMedia(member, id);
  if (asset.mediaType !== 'video' && asset.mediaType !== 'audio') {
    throw new ApiError(422, 'MEDIA_NOT_PLAYABLE', 'This media is not a playable audio or video file');
  }
  const provider = getStorageProvider();
  return { asset, playbackUrl: provider.getPlaybackUrl(asset) };
}

export async function deleteMedia(member, id) {
  const asset = await mediaModel.findMediaById(id);
  if (!asset) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media not found');
  assertOwnerOrAdmin(member, asset);

  const provider = getStorageProvider();
  await provider.deleteFile(asset);
  return mediaModel.deleteMedia(id);
}

export async function listForBlog(blogId) {
  return mediaModel.listMediaByBlog(blogId);
}

export async function listForArticle(articleId) {
  return mediaModel.listMediaByArticle(articleId);
}

export const mediaService = {
  createUploadUrl,
  completeUpload,
  getMedia,
  getPlaybackUrl,
  deleteMedia,
  listForBlog,
  listForArticle
};
