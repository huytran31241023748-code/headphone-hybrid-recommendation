import { listProducts, findProduct } from '../repositories/products.repository.js';
import { validateProductId } from '../validators/rating.validator.js';
import { AppError } from '../utils/errors.js';

export function getProducts(db, query) {
  if (query !== undefined && (typeof query !== 'string' || query.length > 100)) {
    throw new AppError(400, 'INVALID_QUERY', 'Từ khóa tìm kiếm tối đa 100 ký tự.');
  }
  return listProducts(db, query?.trim() || '');
}

export function getProduct(db, productId) {
  validateProductId(productId);
  const product = findProduct(db, productId);
  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
  return product;
}
