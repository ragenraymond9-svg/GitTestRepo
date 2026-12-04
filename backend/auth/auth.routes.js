import { Router } from 'express';
import {
  register,
  login,
  logout,
  refresh,
  forgotPassword,
  resetPassword,
  me,
  changePassword
} from './auth.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import {
  validateRegister,
  validateLogin,
  validateRefresh,
  validateForgotPassword,
  validateResetPassword,
  validatePasswordChange
} from './auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validateRequest(validateRegister), register);
router.post('/login', authLimiter, validateRequest(validateLogin), login);
router.post('/logout', logout);
router.post('/refresh', authLimiter, validateRequest(validateRefresh), refresh);
router.post('/forgot-password', authLimiter, validateRequest(validateForgotPassword), forgotPassword);
router.post('/reset-password', authLimiter, validateRequest(validateResetPassword), resetPassword);
router.get('/me', authenticate, me);
router.patch('/password', authenticate, authLimiter, validateRequest(validatePasswordChange), changePassword);

export default router;
