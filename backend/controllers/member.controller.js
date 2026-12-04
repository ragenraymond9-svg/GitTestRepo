import { sendSuccess } from '../utils/ApiResponse.js';
import { parsePagination, getPaginationMeta } from '../utils/pagination.js';
import * as memberService from '../services/member.service.js';
import { clearAuthCookies } from '../auth/token.service.js';

export async function listMembers(req, res, next) {
  try {
    const { page, limit, offset, search } = parsePagination(req.query);
    const { members, total } = await memberService.listMembers({ page, limit, offset, search });
    return sendSuccess(res, 200, 'Members retrieved successfully', members, getPaginationMeta(total, page, limit));
  } catch (error) {
    return next(error);
  }
}

export async function getMemberById(req, res, next) {
  try {
    const member = await memberService.getPublicById(req.params.id);
    return sendSuccess(res, 200, 'Member retrieved successfully', member);
  } catch (error) {
    return next(error);
  }
}

export async function getMemberByUsername(req, res, next) {
  try {
    const member = await memberService.getPublicByUsername(req.params.username);
    return sendSuccess(res, 200, 'Member retrieved successfully', member);
  } catch (error) {
    return next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    const member = await memberService.updateProfile(req.member.id, req.body);
    return sendSuccess(res, 200, 'Profile updated successfully', member);
  } catch (error) {
    return next(error);
  }
}

export async function deleteMe(req, res, next) {
  try {
    await memberService.deleteAccount(req.member.id);
    clearAuthCookies(res);
    return sendSuccess(res, 200, 'Account deleted successfully');
  } catch (error) {
    return next(error);
  }
}
