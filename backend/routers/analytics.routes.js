import { Router } from 'express';
import { getOverview, getArticleStats, getBlogStats } from '../controllers/analytics.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';

const router = Router();

router.get('/overview', authenticate, authorize('editor', 'administrator'), getOverview);
router.get('/articles/:id', authenticate, getArticleStats);
router.get('/blogs/:id', authenticate, getBlogStats);

export default router;
