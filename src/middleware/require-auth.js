import { AppError } from '../utils/errors.js';

export function requireAuth(req, _res, next) {
  // TODO(authentication-api): mount verified server-side sessions before this guard.
  if (!req.session?.accountId) {
    return next(new AppError(401, 'AUTH_REQUIRED', 'Vui lòng đăng nhập để sử dụng chức năng này.'));
  }
  next();
}
