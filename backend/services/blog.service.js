import { ApiError } from '../utils/ApiError.js';
import { slugify } from '../utils/slugify.js';
import { randomUUID } from 'node:crypto';
import * as blogModel from '../models/blog.model.js';

const ALLOWED_SORT_COLUMNS = ['published_at', 'created_at', 'updated_at', 'title'];

function assertCanModify(member, blog) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  if (member.role === 'administrator' || member.role === 'editor') return;
  if (blog && blog.authorId === member.id) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this blog');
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

  const [blogs, total] = await Promise.all([
    blogModel.listPublishedBlogs(filters),
    blogModel.countPublishedBlogs(filters)
  ]);

  return {
    blogs,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 }
  };
}

export async function getPublishedBySlug(slug) {
  const blog = await blogModel.findPublishedBlogBySlug(slug);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  return blog;
}

export async function getPublishedBlogById(id) {
  const blog = await blogModel.findPublishedBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  return blog;
}

export async function getById(id, member) {
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  if (blog.status === 'published') return blog;
  if (!member) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  if (member.role === 'editor' || member.role === 'administrator' || blog.authorId === member.id) return blog;
  throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
}

export async function create(member, data) {
  if (!member) throw new ApiError(401, 'AUTH_REQUIRED', 'Authentication required');
  const status = data.status === 'published' ? 'published' : 'draft';
  if (status === 'published') assertCanPublish(member);

  let slug = slugify(data.slug || data.title);
  const existing = await blogModel.findBlogBySlug(slug);
  if (existing) slug = slug + '-' + randomUUID().slice(0, 8);

  const blog = await blogModel.createBlog({
    authorId: member.id,
    title: data.title,
    slug,
    description: data.description || null,
    content: data.content || null,
    status,
    featuredThumbnailId: data.featuredThumbnailId || null,
    categoryId: data.categoryId || null
  });
  return blogModel.findBlogById(blog.id);
}

export async function update(member, id, data) {
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  assertCanModify(member, blog);

  const fields = {};
  for (const key of ['title', 'description', 'content', 'featuredThumbnailId', 'categoryId']) {
    if (data[key] !== undefined) fields[key] = data[key];
  }
  if (data.slug !== undefined) fields.slug = slugify(data.slug);

  await blogModel.updateBlog(id, fields);
  return blogModel.findBlogById(id);
}

export async function archive(member, id) {
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  assertCanModify(member, blog);
  await blogModel.archiveBlog(id);
  return blogModel.findBlogById(id);
}

export async function publish(member, id) {
  assertCanPublish(member);
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  await blogModel.publishBlog(id);
  return blogModel.findBlogById(id);
}

export async function unpublish(member, id) {
  assertCanPublish(member);
  const blog = await blogModel.findBlogById(id);
  if (!blog) throw new ApiError(404, 'BLOG_NOT_FOUND', 'Blog not found');
  await blogModel.unpublishBlog(id);
  return blogModel.findBlogById(id);
}

export async function getRelated(blog) {
  if (!blog.categoryId) return [];
  return blogModel.listRelatedBlogs({ blogId: blog.id, categoryId: blog.categoryId, limit: 4 });
}
