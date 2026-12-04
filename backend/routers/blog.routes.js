import { Router } from 'express';
import {
  listBlogs,
  getBlogBySlug,
  createBlog,
  updateBlog,
  deleteBlog,
  publishBlog,
  unpublishBlog,
  recordBlogView,
  getBlogStatistics,
  getBlogMedia
} from '../controllers/blog.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateCreateBlog, validateUpdateBlog } from '../validators/blog.validator.js';
import { mediaService } from '../services/media.service.js';

const router = Router();

router.get('/', listBlogs);
router.get('/:slug', getBlogBySlug);
router.post('/', authenticate, authorize('member', 'editor', 'administrator'), validateRequest(validateCreateBlog), createBlog);
router.patch('/:id', authenticate, validateRequest(validateUpdateBlog), updateBlog);
router.delete('/:id', authenticate, deleteBlog);
router.post('/:id/publish', authenticate, authorize('editor', 'administrator'), publishBlog);
router.post('/:id/unpublish', authenticate, authorize('editor', 'administrator'), unpublishBlog);
router.post('/:id/views', recordBlogView);
router.get('/:id/statistics', authenticate, getBlogStatistics);
router.get('/:id/media', getBlogMedia);

export default router;
