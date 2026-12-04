import { Router } from 'express';
import { listLinks, getLink, createLink, updateLink, deleteLink } from '../controllers/link.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateCreateLink, validateUpdateLink } from '../validators/link.validator.js';

const router = Router();

router.get('/', listLinks);
router.get('/:id', getLink);
router.post('/', authenticate, validateRequest(validateCreateLink), createLink);
router.patch('/:id', authenticate, validateRequest(validateUpdateLink), updateLink);
router.delete('/:id', authenticate, deleteLink);

export default router;
