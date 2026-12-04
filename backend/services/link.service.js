import { ApiError } from '../utils/ApiError.js';
import * as linkModel from '../models/link.model.js';

function isSafeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch (error) {
    return false;
  }
}

function assertOwnerOrAdmin(member, link) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || link.ownerId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this link');
}

export async function createLink(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (!isSafeUrl(data.destinationUrl)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Destination URL must be a valid http or https URL');
  }
  return linkModel.createLink({
    destinationUrl: data.destinationUrl,
    displayTitle: data.displayTitle || null,
    description: data.description || null,
    ownerId: member.id,
    articleId: data.articleId || null,
    blogId: data.blogId || null
  });
}

export async function listLinks(queryParams = {}) {
  const page = Math.max(parseInt(queryParams.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit || '20', 10), 1), 100);
  const offset = (page - 1) * limit;
  const links = await linkModel.listLinks({
    limit,
    offset,
    articleId: queryParams.articleId || null,
    blogId: queryParams.blogId || null
  });
  return { links, meta: { page, limit } };
}

export async function getLink(id) {
  const link = await linkModel.findLinkById(id);
  if (!link) throw new ApiError(404, 'LINK_NOT_FOUND', 'Link not found');
  return link;
}

export async function updateLink(member, id, data) {
  const link = await linkModel.findLinkById(id);
  if (!link) throw new ApiError(404, 'LINK_NOT_FOUND', 'Link not found');
  assertOwnerOrAdmin(member, link);

  if (data.destinationUrl && !isSafeUrl(data.destinationUrl)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Destination URL must be a valid http or https URL');
  }

  const fields = {};
  for (const key of ['destinationUrl', 'displayTitle', 'description', 'articleId', 'blogId']) {
    if (data[key] !== undefined) fields[key] = data[key];
  }
  return linkModel.updateLink(id, fields);
}

export async function deleteLink(member, id) {
  const link = await linkModel.findLinkById(id);
  if (!link) throw new ApiError(404, 'LINK_NOT_FOUND', 'Link not found');
  assertOwnerOrAdmin(member, link);
  return linkModel.deleteLink(id);
}
