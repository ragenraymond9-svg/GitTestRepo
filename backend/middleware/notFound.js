import { ApiError } from '../utils/ApiError.js';

export function notFound(req, res, next) {
  if (req.originalUrl.startsWith('/api/')) {
    return next(new ApiError(404, 'NOT_FOUND', 'Resource not found'));
  }
  return res.status(404).render('pages/404', { title: 'Page not found' });
}
