import { AppError } from '../utils/errors.js';

export function sameOrigin(config) {
  return (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('Origin');
    const expected = config.appOrigin || `${req.protocol}://${req.get('Host')}`;
    if (req.get('Sec-Fetch-Site') === 'cross-site' || (origin && origin !== expected)) {
      return next(new AppError(403, 'ORIGIN_REJECTED', 'Yêu cầu phải được gửi từ website của hệ thống.'));
    }
    next();
  };
}
