import { getProducts, getProduct } from '../services/products.service.js';

export function productsController(db) {
  return {
    list(req, res) {
      const products = getProducts(db, req.query.q);
      res.json({ success: true, data: products, meta: { total: products.length } });
    },
    detail(req, res) {
      res.json({ success: true, data: getProduct(db, req.params.productId) });
    },
  };
}
