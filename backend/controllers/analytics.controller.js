import { sendSuccess } from '../utils/ApiResponse.js';
import * as analyticsService from '../services/analytics.service.js';
import * as articleService from '../services/article.service.js';
import * as blogService from '../services/blog.service.js';

export async function getOverview(req, res, next) {
  try {
    const overview = await analyticsService.getOverview();
    return sendSuccess(res, 200, 'Analytics overview retrieved successfully', overview);
  } catch (error) {
    return next(error);
  }
}

export async function getArticleStats(req, res, next) {
  try {
    await articleService.getById(req.params.id, req.member);
    const stats = await analyticsService.getArticleStats(req.params.id);
    return sendSuccess(res, 200, 'Article statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}

export async function getBlogStats(req, res, next) {
  try {
    await blogService.getById(req.params.id, req.member);
    const stats = await analyticsService.getBlogStats(req.params.id);
    return sendSuccess(res, 200, 'Blog statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}
