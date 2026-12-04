import { ApiError } from '../utils/ApiError.js';
import { slugify } from '../utils/slugify.js';
import { randomUUID } from 'node:crypto';
import * as articleModel from '../models/article.model.js';

const ALLOWED_SORT_COLUMNS = ['published_at', 'created_at', 'updated_at', 'title'];

function assertCanModify(member, article) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || member.role === 'editor') return;
  if (article && article.authorId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this article');
}

function assertCanPublish(member) {
  if (!member || (member.role !== 'editor' && member.role !== 'administrator')) {
    throw new ApiError(403, 'FORBIDDEN', 'Only editors and administrators can publish content');
  }
}

export async function listPublic(queryParams = {}) {
  const page = Math.max(parseInt(queryParams.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit || '20', 10), 1), 100);
  const offset = (page - 1) * limit;
  const sort = ALLOWED_SORT_COLUMNS.includes(queryParams.sort) ? queryParams.sort : 'published_at';
  const order = (queryParams.order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const filters = {
    limit,
    offset,
    sort,
    order,
    authorId: queryParams.authorId || null,
    categorySlug: queryParams.category || null,
    tagSlug: queryParams.tag || null,
    search: queryParams.search || queryParams.q || null
  };

  const [articles, total] = await Promise.all([
    articleModel.listPublishedArticles(filters),
    articleModel.countPublishedArticles(filters)
  ]);

  return {
    articles,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 }
  };
}

export async function getPublishedBySlug(slug) {
  const article = await articleModel.findPublishedArticleBySlug(slug);
  if (!article) {
    throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  }
  return article;
}

export async function getPublishedArticleById(id) {
  const article = await articleModel.findPublishedArticleById(id);
  if (!article) {
    throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  }
  return article;
}

export async function getById(id, member) {
  const article = await articleModel.findArticleById(id);
  if (!article) {
    throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  }
  if (article.status === 'published') return article;
  if (!member) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  if (member.role === 'editor' || member.role === 'administrator' || article.authorId === member.id) return article;
  throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
}

export async function create(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');

  const status = data.status === 'published' ? 'published' : 'draft';
  if (status === 'published') assertCanPublish(member);

  let slug = slugify(data.slug || data.title);
  const existing = await articleModel.findArticleBySlug(slug);
  if (existing) {
    slug = slug + '-' + randomUUID().slice(0, 8);
  }

  const article = await articleModel.createArticle({
    authorId: member.id,
    title: data.title,
    slug,
    shortDescription: data.shortDescription || null,
    content: data.content,
    status,
    featuredImageId: data.featuredImageId || null,
    categoryId: data.categoryId || null
  });

  return articleModel.findArticleById(article.id);
}

export async function update(member, id, data) {
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  assertCanModify(member, article);

  const fields = {};
  for (const key of ['title', 'shortDescription', 'content', 'featuredImageId', 'categoryId']) {
    if (data[key] !== undefined) fields[key] = data[key];
  }
  if (data.slug !== undefined) fields.slug = slugify(data.slug);

  await articleModel.updateArticle(id, fields);
  return articleModel.findArticleById(id);
}

export async function archive(member, id) {
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  assertCanModify(member, article);
  await articleModel.archiveArticle(id);
  return articleModel.findArticleById(id);
}

export async function publish(member, id) {
  assertCanPublish(member);
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  await articleModel.publishArticle(id);
  return articleModel.findArticleById(id);
}

export async function unpublish(member, id) {
  assertCanPublish(member);
  const article = await articleModel.findArticleById(id);
  if (!article) throw new ApiError(404, 'ARTICLE_NOT_FOUND', 'Article not found');
  await articleModel.unpublishArticle(id);
  return articleModel.findArticleById(id);
}
