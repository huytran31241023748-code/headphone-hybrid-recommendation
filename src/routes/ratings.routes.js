import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.js';
import { ratingsController } from '../controllers/ratings.controller.js';

export const ratingsRouter = Router();
ratingsRouter.use(requireAuth);
ratingsRouter.get('/me', ratingsController.history);
ratingsRouter.put('/:productId', ratingsController.save);
