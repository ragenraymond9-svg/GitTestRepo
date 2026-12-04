import { sendSuccess } from '../utils/ApiResponse.js';
import * as blogService from '../services/blog.service.js';
import * as analyticsService from '../services/analytics.service.js';
import { getPaginationMeta } from '../utils/pagination.js';

export async function listBlogs(req, res, next) {
  try {
    const result = await blogService.listPublic(req.query);
    return sendSuccess(res, 200, 'Blogs retrieved successfully', result.blogs, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function getBlogBySlug(req, res, next) {
  try {
    const blog = await blogService.getPublishedBySlug(req.params.slug);
    const related = await blogService.getRelated(blog);
    return sendSuccess(res, 200, 'Blog retrieved successfully', { ...blog, related });
  } catch (error) {
    return next(error);
  }
}

export async function createBlog(req, res, next) {
  try {
    const blog = await blogService.create(req.member, req.body);
    return sendSuccess(res, 201, 'Blog created successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function updateBlog(req, res, next) {
  try {
    const blog = await blogService.update(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Blog updated successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function deleteBlog(req, res, next) {
  try {
    const blog = await blogService.archive(req.member, req.params.id);
    return sendSuccess(res, 200, 'Blog archived successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function publishBlog(req, res, next) {
  try {
    const blog = await blogService.publish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Blog published successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function unpublishBlog(req, res, next) {
  try {
    const blog = await blogService.unpublish(req.member, req.params.id);
    return sendSuccess(res, 200, 'Blog unpublished successfully', blog);
  } catch (error) {
    return next(error);
  }
}

export async function recordBlogView(req, res, next) {
  try {
    const blog = await blogService.getPublishedById(req.params.id);
    await analyticsService.recordView('blog', blog.id, {
      memberId: req.member ? req.member.id : null,
      visitorRef: req.body.visitorRef || req.ip || null
    });
    return sendSuccess(res, 202, 'Blog view recorded');
  } catch (error) {
    return next(error);
  }
}

export async function getBlogStatistics(req, res, next) {
  try {
    const blog = await blogService.getById(req.params.id, req.member);
    const stats = await analyticsService.getBlogStats(blog.id);
    return sendSuccess(res, 200, 'Blog statistics retrieved successfully', stats);
  } catch (error) {
    return next(error);
  }
}

export async function getBlogMedia(req, res, next) {
  try {
    const blog = await blogService.getPublishedById(req.params.id);
    const media = await mediaService.listForBlog(blog.id);
    return sendSuccess(res, 200, 'Blog media retrieved successfully', media);
  } catch (error) {
    return next(error);
  }
}
