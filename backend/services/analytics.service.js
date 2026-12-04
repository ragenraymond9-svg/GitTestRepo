import { ApiError } from '../utils/ApiError.js';
import * as analyticsModel from '../models/analytics.model.js';

const VALID_TARGETS = ['article', 'blog'];

export async function recordView(targetType, targetId, { memberId = null, visitorRef = null } = {}) {
  if (!VALID_TARGETS.includes(targetType)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'targetType must be article or blog');
  }
  const ref = visitorRef || 'anonymous';
  return analyticsModel.recordViewEvent(targetType, targetId, ref, memberId);
}

export async function getArticleStats(articleId) {
  return analyticsModel.getContentStats('article', articleId);
}

export async function getBlogStats(blogId) {
  return analyticsModel.getContentStats('blog', blogId);
}

export async function getOverview() {
  return analyticsModel.getOverview();
}
