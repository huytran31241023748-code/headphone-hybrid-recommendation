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
  return { port, host: env.HOST || '127.0.0.1', dbPath, publicPath };
}
