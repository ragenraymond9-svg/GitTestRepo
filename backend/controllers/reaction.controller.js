import { sendSuccess } from '../utils/ApiResponse.js';
import * as reactionService from '../services/reaction.service.js';

export async function react(req, res, next) {
  try {
    const reaction = await reactionService.react(req.member, req.body);
    return sendSuccess(res, 201, 'Reaction saved successfully', reaction);
  } catch (error) {
    return next(error);
  }
}

export async function removeReaction(req, res, next) {
  try {
    const reaction = await reactionService.removeReaction(req.member, req.params.id);
    return sendSuccess(res, 200, 'Reaction removed successfully', reaction);
  } catch (error) {
    return next(error);
  }
}

export async function getReactionCounts(req, res, next) {
  try {
    const counts = await reactionService.getReactionCounts(req.query.targetType, req.query.targetId);
    return sendSuccess(res, 200, 'Reaction counts retrieved successfully', counts);
  } catch (error) {
    return next(error);
  }
}
