import { sendSuccess } from '../utils/ApiResponse.js';
import * as linkService from '../services/link.service.js';

export async function listLinks(req, res, next) {
  try {
    const result = await linkService.listLinks(req.query);
    return sendSuccess(res, 200, 'Links retrieved successfully', result.links, result.meta);
  } catch (error) {
    return next(error);
  }
}

export async function getLink(req, res, next) {
  try {
    const link = await linkService.getLink(req.params.id);
    return sendSuccess(res, 200, 'Link retrieved successfully', link);
  } catch (error) {
    return next(error);
  }
}

export async function createLink(req, res, next) {
  try {
    const link = await linkService.createLink(req.member, req.body);
    return sendSuccess(res, 201, 'Link created successfully', link);
  } catch (error) {
    return next(error);
  }
}

export async function updateLink(req, res, next) {
  try {
    const link = await linkService.updateLink(req.member, req.params.id, req.body);
    return sendSuccess(res, 200, 'Link updated successfully', link);
  } catch (error) {
    return next(error);
  }
}

export async function deleteLink(req, res, next) {
  try {
    const link = await linkService.deleteLink(req.member, req.params.id);
    return sendSuccess(res, 200, 'Link deleted successfully', link);
  } catch (error) {
    return next(error);
  }
}
