import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { authRateLimit } from '../middleware/auth-rate-limit.js';

export function createAuthRouter() {
  const router = Router();
  const throttle = authRateLimit();
  router.get('/me', authController.me);
  router.post('/register', throttle, authController.register);
  router.post('/login', throttle, authController.login);
  router.post('/logout', authController.logout);
  return router;
}
