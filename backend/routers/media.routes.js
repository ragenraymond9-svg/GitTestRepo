import { Router } from 'express';
import {
  createUploadUrl,
  completeUpload,
  getMedia,
  getPlaybackUrl,
  deleteMedia
} from '../controllers/media.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateUploadUrl } from '../validators/media.validator.js';

const router = Router();

router.post('/upload-url', authenticate, validateRequest(validateUploadUrl), createUploadUrl);
router.post('/:id/complete-upload', authenticate, completeUpload);
router.get('/:id', getMedia);
router.get('/:id/playback', getPlaybackUrl);
router.delete('/:id', authenticate, deleteMedia);

export default router;
