import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';

export const authRouter = Router();
authRouter.get('/me', authController.me);
authRouter.post('/register', authController.register);
authRouter.post('/login', authController.login);
authRouter.post('/logout', authController.logout);
