import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = fileURLToPath(new URL('../../', import.meta.url));

export function readConfig(env = process.env) {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT phải là số nguyên từ 1 đến 65535.');
  }
  const dbPath = path.resolve(projectRoot, env.DB_PATH || 'data/runtime/headphones.sqlite');
  const publicPath = path.join(projectRoot, 'public');
  const relative = path.relative(publicPath, dbPath);
  if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
    throw new Error('DB_PATH không được nằm trong thư mục public.');
  }
  const sessionTtlSeconds = Number(env.SESSION_TTL_SECONDS ?? 28800);
  if (!Number.isInteger(sessionTtlSeconds) || sessionTtlSeconds < 300 || sessionTtlSeconds > 604800) {
    throw new Error('SESSION_TTL_SECONDS phải từ 300 đến 604800 giây.');
  }
  let appOrigin;
  if (env.APP_ORIGIN) {
    const url = new URL(env.APP_ORIGIN);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== env.APP_ORIGIN) throw new Error('APP_ORIGIN phải là origin HTTP(S), không kèm đường dẫn.');
    appOrigin = url.origin;
  }
  return { port, host: env.HOST || '127.0.0.1', dbPath, publicPath,
    nodeEnv: env.NODE_ENV || 'development', sessionTtlSeconds, appOrigin };
}
