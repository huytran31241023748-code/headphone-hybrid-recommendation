import express from 'express';
import path from 'node:path';
import { readConfig, projectRoot } from './config/env.js';
import { openDatabase } from './db/connection.js';
import { productsRouter } from './routes/products.routes.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createSessionManager } from './config/session.js';
import { sameOrigin } from './middleware/same-origin.js';
import { ratingsRouter } from './routes/ratings.routes.js';
import { recommendationsRouter } from './routes/recommendations.routes.js';
import { errorHandler } from './middleware/error-handler.js';
import { AppError } from './utils/errors.js';

export function createApp({ db, config = readConfig() } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.db = db ?? openDatabase(config.dbPath);
  app.locals.sessions = createSessionManager(app.locals.db, config);
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', sameOrigin(config));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', app.locals.sessions.middleware);
  app.get('/api/health', (_req, res) => {
    app.locals.db.prepare('SELECT 1').get();
    res.json({ success: true, data: {
      status: 'ok', database: 'ok', stage: 'development',
      features: { product_read: true, authentication: true, ratings: false, recommendations: false, experiments: false },
    } });
  });
  app.use('/api/auth', createAuthRouter());
  app.use('/api/products', productsRouter(app.locals.db));
  app.use('/api/ratings', ratingsRouter);
  app.use('/api/recommendations', recommendationsRouter);
  app.use('/api', () => { throw new AppError(404, 'API_NOT_FOUND', 'Không tìm thấy API.'); });
  app.use('/vendor/bootstrap', express.static(path.join(projectRoot, 'node_modules/bootstrap/dist'), { dotfiles: 'deny' }));
  app.use(express.static(config.publicPath, { dotfiles: 'deny' }));
  app.use((_req, res) => { res.status(404).sendFile(path.join(config.publicPath, '404.html')); });
  app.use(errorHandler);
  return app;
}
