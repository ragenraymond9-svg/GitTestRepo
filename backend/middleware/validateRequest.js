import { ApiError } from '../utils/ApiError.js';

export function validateRequest(validator) {
  return (req, res, next) => {
    const result = validator(req.body || {});
    if (result && result.valid === false) {
      return next(new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed', result.errors));
    }
    return next();
  };
}
