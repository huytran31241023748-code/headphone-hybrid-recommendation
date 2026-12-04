import { AppError } from '../utils/errors.js';

// Bounded, per-process protection for expensive password derivations.
export function authRateLimit({ limit = 30, windowMs = 5 * 60 * 1000 } = {}) {
  const clients = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, row] of clients) if (row.until <= now) clients.delete(key);
    const key = req.ip;
    const row = clients.get(key) ?? { count: 0, until: now + windowMs };
    if ((!clients.has(key) && clients.size >= 4096) || row.count >= limit) {
      res.set('Retry-After', String(Math.ceil((row.until - now) / 1000)));
      return next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Có quá nhiều yêu cầu tài khoản. Vui lòng thử lại sau.'));
    }
    row.count++;
    clients.set(key, row);
    next();
  };
}
