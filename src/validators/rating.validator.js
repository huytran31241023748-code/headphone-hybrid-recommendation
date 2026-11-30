import { AppError } from '../utils/errors.js';

export function validateProductId(productId) {
  if (!/^HP\d{3,}$/.test(productId)) throw new AppError(400, 'INVALID_PRODUCT_ID', 'Mã sản phẩm không hợp lệ.');
}

export function validateRating(body) {
  if (!Number.isInteger(body?.rating) || body.rating < 1 || body.rating > 5) {
    throw new AppError(400, 'INVALID_RATING', 'Điểm đánh giá phải là số nguyên từ 1 đến 5.');
  }
}
