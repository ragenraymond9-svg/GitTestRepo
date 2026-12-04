import { sendSuccess } from '../utils/ApiResponse.js';
import * as commentService from '../services/comment.service.js';

export async function listComments(req, res, next) {
  try {
    const page = parseInt(req.query.page || '1', 10);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 100);
    const result = await commentService.listComments(req.query.targetType, req.query.targetId, { page, limit });
    return sendSuccess(res, 200, 'Comments retrieved successfully', result.comments, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function createComment(req, res, next) {
  try {
    const comment = await commentService.createComment(req.member, req.body);
    return sendSuccess(res, 201, 'Comment created successfully', comment);
  } catch (error) {
    return next(error);
  }
}

export async function updateComment(req, res, next) {
  try {
    const comment = await commentService.updateComment(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Comment updated successfully', comment);
  } catch (error) {
    return next(error);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const comment = await commentService.deleteComment(req.member, req.params.id);
    return sendSuccess(res, 200, 'Comment deleted successfully', comment);
  } catch (error) {
    return next(error);
  }
}
