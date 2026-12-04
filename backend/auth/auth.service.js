import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { environment } from '../config/environment.js';
import { hashPassword, verifyPassword, validatePasswordPolicy } from './password.service.js';
import {
  generateAccessToken,
  generateRefreshToken,
  generatePasswordResetToken,
  verifyRefreshToken,
  verifyPasswordResetToken
} from './token.service.js';
import * as authModel from './auth.model.js';

export function toPublicMember(member) {
  if (!member) return null;
  return {
    id: member.id,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    createdAt: member.created_at
  };
}

export function toPrivateMember(member) {
  if (!member) return null;
  return {
    id: member.id,
    email: member.email,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    status: member.status,
    settings: member.settings,
    createdAt: member.created_at,
    updatedAt: member.updated_at
  };
}

async function issueTokens(member, req) {
  const accessToken = generateAccessToken(member);
  const refresh = generateRefreshToken(member);

  await authModel.createSession({
    memberId: member.id,
    jti: refresh.jti,
    type: 'refresh',
    userAgent: req.headers ? req.headers['user-agent'] : null,
    ipAddress: req.ip || null,
    expiresAt: refresh.expiresAt
  });

  return { accessToken, refreshToken: refresh.token };
}

export async function register(data, req) {
  const existingEmail = await authModel.findMemberByEmail(data.email);
  if (existingEmail) {
    throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  }

  const existingUsername = await authModel.findMemberByUsername(data.username);
  if (existingUsername) {
    throw new ApiError(409, 'USERNAME_TAKEN', 'This username is already taken');
  }

  const passwordError = validatePasswordPolicy(data.password);
  if (passwordError) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Password does not meet policy', { password: passwordError });
  }

  const passwordHash = await hashPassword(data.password);
  const member = await authModel.createMember({
    email: data.email,
    username: data.username,
    passwordHash,
    displayName: data.displayName || data.username
  });

  const tokens = await issueTokens(member, req);
  return { member: toPrivateMember(member), tokens };
}

export async function login(data, req) {
  const member = await authModel.findMemberByEmail(data.email);
  if (!member) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (member.status !== 'active') {
    throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Account is not active');
  }

  const valid = await verifyPassword(data.password, member.password_hash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const tokens = await issueTokens(member, req);
  return { member: toPrivateMember(member), tokens };
}

export async function logout(refreshToken) {
  if (!refreshToken) return;
  try {
    const payload = await verifyRefreshToken(refreshToken);
    await authModel.revokeSession(payload.jti);
  } catch (error) {
    // Invalid refresh tokens are ignored during logout.
  }
}

export async function refresh(refreshToken, req) {
  if (!refreshToken) {
    throw new ApiError(401, 'REFRESH_REQUIRED', 'Refresh token is required');
  }

  let payload;
  try {
    payload = await verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token');
  }

  const session = await authModel.findSessionByJti(payload.jti);
  if (!session || session.revoked_at || session.type !== 'refresh') {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token has been revoked');
  }
  if (new Date(session.expires_at) <= new Date()) {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token has expired');
  }

  const member = await authModel.findMemberById(session.member_id);
  if (!member || member.status !== 'active') {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Member is no longer active');
  }

  await authModel.revokeSession(session.jti);
  const tokens = await issueTokens(member, req);
  return { member: toPrivateMember(member), tokens };
}

export async function getCurrentMember(memberId) {
  const member = await authModel.findMemberById(memberId);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return toPrivateMember(member);
}

export async function changePassword(memberId, currentPassword, newPassword) {
  const member = await authModel.findMemberById(memberId);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }

  const valid = await verifyPassword(currentPassword, member.password_hash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
  }

  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Password does not meet policy', { password: policyError });
  }

  const passwordHash = await hashPassword(newPassword);
  await authModel.updateMemberPassword(memberId, passwordHash);
  await authModel.revokeAllMemberSessions(memberId);
}

export async function forgotPassword(email) {
  const member = await authModel.findMemberByEmail(email);
  if (!member) return;

  const reset = generatePasswordResetToken(member);
  await authModel.createSession({
    memberId: member.id,
    jti: reset.jti,
    type: 'password_reset',
    userAgent: null,
    ipAddress: null,
    expiresAt: reset.expiresAt
  });

  if (environment.nodeEnv !== 'production') {
    logger.info({ resetToken: reset.token }, 'Password reset token generated (development only)');
  }
}

export async function resetPassword(token, newPassword) {
  let payload;
  try {
    payload = await verifyPasswordResetToken(token);
  } catch (error) {
    throw new ApiError(401, 'INVALID_RESET_TOKEN', 'Invalid or expired reset token');
  }

  const session = await authModel.findSessionByJti(payload.jti);
  if (!session || session.revoked_at || session.type !== 'password_reset') {
    throw new ApiError(401, 'INVALID_RESET_TOKEN', 'Invalid reset token');
  }
  if (new Date(session.expires_at) <= new Date()) {
    throw new ApiError(401, 'INVALID_RESET_TOKEN', 'Reset token has expired');
  }

  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Password does not meet policy', { password: policyError });
  }

  const passwordHash = await hashPassword(newPassword);
  await authModel.updateMemberPassword(session.member_id, passwordHash);
  await authModel.revokeAllMemberSessions(session.member_id);
}
