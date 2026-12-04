import { sendSuccess } from '../utils/ApiResponse.js';
import * as authService from './auth.service.js';
import {
  setAuthCookies,
  clearAuthCookies,
  generateCsrfToken,
  verifyCsrfToken
} from './token.service.js';
import { ApiError } from '../utils/ApiError.js';

function csrfFromRequest(req) {
  return req.headers['x-csrf-token'] || (req.body && req.body.csrfToken) || null;
}

export async function register(req, res, next) {
  try {
    const result = await authService.register(req.body, req);
    const csrfToken = generateCsrfToken();
    setAuthCookies(res, { ...result.tokens, csrfToken });
    return sendSuccess(res, 201, 'Registration successful', {
      member: result.member,
      accessToken: result.tokens.accessToken,
      csrfToken
    });
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.login(req.body, req);
    const csrfToken = generateCsrfToken();
    setAuthCookies(res, { ...result.tokens, csrfToken });
    return sendSuccess(res, 200, 'Login successful', {
      member: result.member,
      accessToken: result.tokens.accessToken,
      csrfToken
    });
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    await authService.logout(req.cookies ? req.cookies.refresh_token : null);
    clearAuthCookies(res);
    return sendSuccess(res, 200, 'Logout successful');
  } catch (error) {
    return next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const csrfToken = csrfFromRequest(req);
    try {
      verifyCsrfToken(csrfToken);
    } catch (error) {
      return next(new ApiError(403, 'CSRF_FAILED', 'CSRF validation failed'));
    }
    const refreshToken = req.cookies ? req.cookies.refresh_token : null;
    const result = await authService.refresh(refreshToken || req.body.refreshToken, req);
    const newCsrf = generateCsrfToken();
    setAuthCookies(res, { ...result.tokens, csrfToken: newCsrf });
    return sendSuccess(res, 200, 'Tokens refreshed', {
      member: result.member,
      accessToken: result.tokens.accessToken,
      csrfToken: newCsrf
    });
  } catch (error) {
    return next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    await authService.forgotPassword(req.body.email);
    return sendSuccess(res, 200, 'If the email exists, a reset link has been generated');
  } catch (error) {
    return next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body.token, req.body.newPassword);
    return sendSuccess(res, 200, 'Password reset successful');
  } catch (error) {
    return next(error);
  }
}

export async function me(req, res, next) {
  try {
    const member = await authService.getCurrentMember(req.member.id);
    return sendSuccess(res, 200, 'Current member retrieved', member);
  } catch (error) {
    return next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    await authService.changePassword(req.member.id, req.body.currentPassword, req.body.newPassword);
    clearAuthCookies(res);
    return sendSuccess(res, 200, 'Password changed. Please log in again.');
  } catch (error) {
    return next(error);
  }
}
