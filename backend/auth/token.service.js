import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { environment } from '../config/environment.js';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: environment.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/'
};

export function generateAccessToken(member) {
  return jwt.sign(
    { sub: member.id, email: member.email, role: member.role, type: 'access' },
    environment.jwt.accessSecret,
    { expiresIn: environment.jwt.accessTtl }
  );
}

export function generateRefreshToken(member) {
  const jti = randomUUID();
  const token = jwt.sign(
    { sub: member.id, email: member.email, role: member.role, type: 'refresh' },
    environment.jwt.refreshSecret,
    { expiresIn: environment.jwt.refreshTtl, jwtid: jti }
  );
  const decoded = jwt.decode(token);
  return { token, jti, expiresAt: new Date(decoded.exp * 1000) };
}

export function generatePasswordResetToken(member) {
  const jti = randomUUID();
  const token = jwt.sign(
    { sub: member.id, type: 'password_reset' },
    environment.jwt.refreshSecret,
    { expiresIn: '1h', jwtid: jti }
  );
  const decoded = jwt.decode(token);
  return { token, jti, expiresAt: new Date(decoded.exp * 1000) };
}

export function verifyAccessToken(token) {
  return jwt.verify(token, environment.jwt.accessSecret);
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, environment.jwt.refreshSecret);
  if (payload.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  return payload;
}

export function verifyPasswordResetToken(token) {
  const payload = jwt.verify(token, environment.jwt.refreshSecret);
  if (payload.type !== 'password_reset') {
    throw new Error('Invalid token type');
  }
  return payload;
}

export function generateCsrfToken() {
  return jwt.sign({ purpose: 'csrf' }, environment.csrfSecret, { expiresIn: '1h' });
}

export function verifyCsrfToken(token) {
  if (!token) {
    throw new Error('CSRF token required');
  }
  const payload = jwt.verify(token, environment.csrfSecret);
  if (payload.purpose !== 'csrf') {
    throw new Error('Invalid CSRF token');
  }
  return payload;
}

export function setAuthCookies(res, { accessToken, refreshToken, csrfToken }) {
  res.cookie('access_token', accessToken, COOKIE_OPTIONS);
  res.cookie('refresh_token', refreshToken, COOKIE_OPTIONS);
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    secure: environment.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/'
  });
}

export function clearAuthCookies(res) {
  res.clearCookie('access_token', COOKIE_OPTIONS);
  res.clearCookie('refresh_token', COOKIE_OPTIONS);
  res.clearCookie('csrf_token', { path: '/' });
}
