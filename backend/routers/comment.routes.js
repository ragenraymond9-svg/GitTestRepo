import { Router } from 'express';
import { listComments, createComment, updateComment, deleteComment } from '../controllers/comment.controller.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

router.get('/', listComments);
router.post('/', authenticate, createComment);
router.patch('/:id', authenticate, updateComment);
router.delete('/:id', authenticate, deleteComment);

export default router;
