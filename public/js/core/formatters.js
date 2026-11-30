export const formatPrice = (value) => value === null || value === undefined ? 'Chưa có giá' : new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value);
export const formatDate = (value) => value ? new Intl.DateTimeFormat('vi-VN').format(new Date(value)) : 'Chưa có thông tin';
export function productImage(source) {
  if (typeof source === 'string' && (source.startsWith('/assets/images/') || /^https?:\/\//.test(source))) return source;
  return '/assets/images/placeholders/headphones.svg';
}
