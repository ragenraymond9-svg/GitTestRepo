import { ApiError } from '../utils/ApiError.js';
import * as reactionModel from '../models/reaction.model.js';
import { getPublishedArticleById } from './article.service.js';
import { getPublishedBlogById } from './blog.service.js';

const ALLOWED_TYPES = ['like', 'love', 'helpful'];

async function ensureTargetExists(targetType, targetId) {
  if (targetType === 'article') await getPublishedArticleById(targetId);
  else if (targetType === 'blog') await getPublishedBlogById(targetId);
  else throw new ApiError(422, 'VALIDATION_ERROR', 'targetType must be article or blog');
}

export async function react(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (!ALLOWED_TYPES.includes(data.reactionType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'reactionType must be like, love or helpful');
  }
  await ensureTargetExists(data.targetType, data.targetId);
  return reactionModel.upsertReaction({
    memberId: member.id,
    targetType: data.targetType,
    targetId: data.targetId,
    reactionType: data.reactionType
  });
}

export async function removeReaction(member, id) {
  const reaction = await reactionModel.findReactionById(id);
  if (!reaction) throw new ApiError(404, 'REACTION_NOT_FOUND', 'Reaction not found');
  if (reaction.memberId !== member.id && member.role !== 'administrator') {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to remove this reaction');
  }
  return reactionModel.deleteReaction(id);
}

export async function getReactionCounts(targetType, targetId) {
  await ensureTargetExists(targetType, targetId);
  return reactionModel.countReactions(targetType, targetId);
}
