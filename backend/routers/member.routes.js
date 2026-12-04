import { Router } from 'express';
import {
  listMembers,
  getMemberById,
  getMemberByUsername,
  updateMe,
  deleteMe
} from '../controllers/member.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateMemberUpdate } from '../validators/member.validator.js';

const router = Router();

router.get('/', listMembers);
router.get('/username/:username', getMemberByUsername);
router.get('/:id', getMemberById);
router.patch('/me', authenticate, validateRequest(validateMemberUpdate), updateMe);
router.delete('/me', authenticate, deleteMe);

export default router;
