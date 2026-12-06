import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.js';
import { ratingsController } from '../controllers/ratings.controller.js';

export const ratingsRouter = Router();
ratingsRouter.get('/me', requireAuth, ratingsController.history);
ratingsRouter.get('/:productId', ratingsController.summary);
ratingsRouter.put('/:productId', requireAuth, ratingsController.save);
ratingsRouter.delete('/:productId', requireAuth, ratingsController.remove);
