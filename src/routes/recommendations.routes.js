import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.js';
import { recommendationsController } from '../controllers/recommendations.controller.js';

export const recommendationsRouter = Router();
recommendationsRouter.get('/', requireAuth, recommendationsController);
