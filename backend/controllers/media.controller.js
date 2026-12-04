import { sendSuccess } from '../utils/ApiResponse.js';
import * as mediaService from '../services/media.service.js';

export async function createUploadUrl(req, res, next) {
  try {
    const result = await mediaService.createUploadUrl(req.member, req.body);
    return sendSuccess(res, 201, 'Upload URL generated', result);
  } catch (error) {
    return next(error);
  }
}

export async function completeUpload(req, res, next) {
  try {
    const media = await mediaService.completeUpload(req.member, req.params.id);
    return sendSuccess(res, 200, 'Upload completed', media);
  } catch (error) {
    return next(error);
  }
}

export async function getMedia(req, res, next) {
  try {
    const media = await mediaService.getMedia(req.member, req.params.id);
    return sendSuccess(res, 200, 'Media retrieved successfully', media);
  } catch (error) {
    return next(error);
  }
}

export async function getPlaybackUrl(req, res, next) {
  try {
    const result = await mediaService.getPlaybackUrl(req.member, req.params.id);
    return sendSuccess(res, 200, 'Playback URL retrieved', result);
  } catch (error) {
    return next(error);
  }
}

export async function deleteMedia(req, res, next) {
  try {
    const media = await mediaService.deleteMedia(req.member, req.params.id);
    return sendSuccess(res, 200, 'Media deleted successfully', media);
  } catch (error) {
    return next(error);
  }
}
