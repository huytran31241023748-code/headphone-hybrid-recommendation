import { createHash, randomBytes } from 'node:crypto';
import { findAccountIdentity } from '../repositories/accounts.repository.js';

export const sessionContract = Object.freeze({ identityField: 'accountId', httpOnly: true, sameSite: 'lax', secureInProduction: true });
const digest = token => createHash('sha256').update(token).digest('hex');

export function createSessionManager(db, config) {
  const secure = config.nodeEnv === 'production';
  const cookieName = secure ? '__Host-headphone.sid' : 'headphone.sid';
  const ttlMs = (config.sessionTtlSeconds ?? 28800) * 1000;
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  function tokenFrom(req) {
    const values = String(req.headers.cookie ?? '').split(';').map(p => p.trim())
      .filter(p => p.startsWith(`${cookieName}=`)).map(p => p.slice(cookieName.length + 1));
    return values.length === 1 && /^[a-f0-9]{64}$/.test(values[0]) ? values[0] : null;
  }
  function revoke(req) {
    const token = tokenFrom(req);
    if (token) db.prepare('DELETE FROM Account_Sessions WHERE session_hash = ?').run(digest(token));
    req.session = null;
    req.user = null;
  }
  return {
    middleware(req, res, next) {
      req.session = null;
      req.user = null;
      const token = tokenFrom(req);
      if (token) {
        const row = db.prepare('SELECT account_id, expires_at FROM Account_Sessions WHERE session_hash = ?').get(digest(token));
        if (row && row.expires_at > Date.now()) {
          const user = findAccountIdentity(db, { accountId: row.account_id });
          if (user) { req.session = { accountId: user.account_id, userId: user.user_id }; req.user = user; }
        }
        if (!req.user) { revoke(req); res.clearCookie(cookieName, cookieOptions); }
      }
      next();
    },
    start(req, res, user) {
      const now = Date.now();
      const token = randomBytes(32).toString('hex');
      db.exec('BEGIN IMMEDIATE');
      try {
        revoke(req);
        db.prepare('DELETE FROM Account_Sessions WHERE expires_at <= ?').run(now);
        db.prepare(`INSERT INTO Account_Sessions (session_hash, account_id, created_at, expires_at)
          VALUES (?, ?, ?, ?)`).run(digest(token), user.account_id, now, now + ttlMs);
        db.exec('COMMIT');
      } catch (error) { db.exec('ROLLBACK'); throw error; }
      req.session = { accountId: user.account_id, userId: user.user_id };
      req.user = user;
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: ttlMs });
    },
    logout(req, res) { revoke(req); res.clearCookie(cookieName, cookieOptions); },
  };
}
