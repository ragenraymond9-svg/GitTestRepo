import { sendSuccess } from '../utils/ApiResponse.js';
import * as articleService from '../services/article.service.js';
import * as analyticsService from '../services/analytics.service.js';

export async function listArticles(req, res, next) {
  try {
    const result = await articleService.listPublic(req.query);
    return sendSuccess(res, 200, 'Articles retrieved successfully', result.articles, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function getArticleBySlug(req, res, next) {
  try {
    const article = await articleService.getPublishedBySlug(req.params.slug);
    return sendSuccess(res, 200, 'Article retrieved successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function createArticle(req, res, next) {
  try {
    const article = await articleService.create(req.member, req.body);
    return sendSuccess(res, 201, 'Article created successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function updateArticle(req, res, next) {
  try {
    const article = await articleService.update(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Article updated successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function deleteArticle(req, res, next) {
  try {
    const article = await articleService.archive(req.member, req.params.id);
    return sendSuccess(res, 200, 'Article archived successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function publishArticle(req, res, next) {
  try {
    const article = await articleService.publish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Article published successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function unpublishArticle(req, res, next) {
  try {
    const article = await articleService.unpublish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Article unpublished successfully', article);
  } catch (error) {
    return next(error);
  }
}

export async function getArticleStatistics(req, res, next) {
  try {
    const article = await articleService.getById(req.params.id, req.member);
    const stats = await analyticsService.getArticleStats(article.id);
    return sendSuccess(res, 200, 'Article statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}
