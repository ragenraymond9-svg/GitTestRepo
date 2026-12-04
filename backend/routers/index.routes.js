import { Router } from 'express';
import authRoutes from '../auth/auth.routes.js';
import memberRoutes from './member.routes.js';
import articleRoutes from './article.routes.js';
import blogRoutes from './blog.routes.js';
import mediaRoutes from './media.routes.js';
import linkRoutes from './link.routes.js';
import commentRoutes from './comment.routes.js';
import reactionRoutes from './reaction.routes.js';
import analyticsRoutes from './analytics.routes.js';
import { apiLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(apiLimiter);

router.use('/auth', authRoutes);
router.use('/members', memberRoutes);
router.use('/articles', articleRoutes);
router.use('/blogs', blogRoutes);
router.use('/media', mediaRoutes);
router.use('/links', linkRoutes);
router.use('/comments', commentRoutes);
router.use('/reactions', reactionRoutes);
router.use('/analytics', analyticsRoutes);

export { router as apiRouter };
