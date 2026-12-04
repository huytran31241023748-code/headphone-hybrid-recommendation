import { AppError } from '../utils/errors.js';

export function requireAuth(req, _res, next) {
  // req.session is set exclusively by the verified server-side session middleware.
  if (!req.session?.accountId) {
    return next(new AppError(401, 'AUTH_REQUIRED', 'Vui lòng đăng nhập để sử dụng chức năng này.'));
  }
  next();
}
