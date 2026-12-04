import { verifyAccessToken } from '../auth/token.service.js';
import { findMemberById } from '../auth/auth.model.js';

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const cookieToken = req.cookies ? req.cookies.access_token : null;
    let token = null;

    if (header.startsWith('Bearer ')) {
      token = header.slice(7);
    }
    if (!token && cookieToken) {
      token = cookieToken;
    }

    if (!token) {
      req.member = null;
      return next();
    }

    const payload = await verifyAccessToken(token);
    const member = await findMemberById(payload.sub);

    if (!member || member.status !== 'active') {
      req.member = null;
      return next();
    }

    req.member = {
      id: member.id,
      email: member.email,
      username: member.username,
      role: member.role,
      status: member.status
    };
    return next();
  } catch (error) {
    req.member = null;
    return next();
  }
}
