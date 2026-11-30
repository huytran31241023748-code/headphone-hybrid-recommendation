import { Router } from 'express';
import { productsController } from '../controllers/products.controller.js';

export function productsRouter(db) {
  const router = Router();
  const controller = productsController(db);
  router.get('/', controller.list);
  router.get('/:productId', controller.detail);
  return router;
}
