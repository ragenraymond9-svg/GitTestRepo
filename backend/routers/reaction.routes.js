import { Router } from 'express';
import { react, removeReaction, getReactionCounts } from '../controllers/reaction.controller.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

router.get('/', getReactionCounts);
router.post('/', authenticate, react);
router.delete('/:id', authenticate, removeReaction);

export default router;
