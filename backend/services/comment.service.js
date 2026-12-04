import { ApiError } from '../utils/ApiError.js';
import * as commentModel from '../models/comment.model.js';
import { getPublishedArticleById } from './article.service.js';
import { getPublishedBlogById } from './blog.service.js';

function assertCanModify(member, comment) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator') return;
  if (comment.authorId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this comment');
}

async function ensureTargetExists(targetType, targetId) {
  if (targetType === 'article') {
    await getPublishedArticleById(targetId);
  } else if (targetType === 'blog') {
    await getPublishedBlogById(targetId);
  } else {
    throw new ApiError(422, 'VALIDATION_ERROR', 'targetType must be article or blog');
  }
}

export async function listComments(targetType, targetId, { page = 1, limit = 20 } = {}) {
  await ensureTargetExists(targetType, targetId);
  const offset = (page - 1) * limit;
  const [comments, total] = await Promise.all([
    commentModel.listComments(targetType, targetId, { limit, offset }),
    commentModel.countComments(targetType, targetId)
  ]);
  return { comments, meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 } };
}

export async function createComment(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (!data.content || !String(data.content).trim()) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Comment content is required');
  }
  await ensureTargetExists(data.targetType, data.targetId);
  return commentModel.createComment({
    targetType: data.targetType,
    targetId: data.targetId,
    authorId: member.id,
    content: data.content
  });
}

export async function updateComment(member, id, data) {
  const comment = await commentModel.findCommentById(id);
  if (!comment) throw new ApiError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  assertCanModify(member, comment);
  if (!data.content || !String(data.content).trim()) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Comment content is required');
  }
  return commentModel.updateComment(id, data.content);
}

export async function deleteComment(member, id) {
  const comment = await commentModel.findCommentById(id);
  if (!comment) throw new ApiError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  assertCanModify(member, comment);
  return commentModel.deleteComment(id);
}
