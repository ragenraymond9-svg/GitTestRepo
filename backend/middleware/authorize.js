import { ApiError } from '../utils/ApiError.js';

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.member) {
      return next(new ApiError(401, 'AUTH_REQUIRED', 'Authentication required'));
    }
    if (roles.length > 0 && !roles.includes(req.member.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
    }
    return next();
  };
}
