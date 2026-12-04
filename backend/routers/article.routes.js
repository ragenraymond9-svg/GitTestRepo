import { Router } from 'express';
import {
  listArticles,
  getArticleBySlug,
  createArticle,
  updateArticle,
  deleteArticle,
  publishArticle,
  unpublishArticle,
  getArticleStatistics
} from '../controllers/article.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateCreateArticle, validateUpdateArticle } from '../validators/article.validator.js';

const router = Router();

router.get('/', listArticles);
router.get('/:slug', getArticleBySlug);
router.post('/', authenticate, authorize('member', 'editor', 'administrator'), validateRequest(validateCreateArticle), createArticle);
router.patch('/:id', authenticate, validateRequest(validateUpdateArticle), updateArticle);
router.delete('/:id', authenticate, deleteArticle);
router.post('/:id/publish', authenticate, authorize('editor', 'administrator'), publishArticle);
router.post('/:id/unpublish', authenticate, authorize('editor', 'administrator'), unpublishArticle);
router.get('/:id/statistics', authenticate, getArticleStatistics);

export default router;
