import { apiRequest } from './api-client.js';

// Demo data is available only after an explicit request, never after an API error.
export async function fetchProducts({ demo = false } = {}) {
  if (demo) return (await import('./mock-data.js')).MOCK_HEADPHONES;
  const { data } = await apiRequest('/products');
  if (!Array.isArray(data)) throw new TypeError('Dữ liệu danh mục không hợp lệ.');
  return data;
}

export async function fetchProduct(id, { demo = false } = {}) {
  if (demo) {
    const products = await fetchProducts({ demo: true });
    const product = products.find(item => item.product_id === id);
    if (!product) throw Object.assign(new Error('Không tìm thấy sản phẩm minh họa.'), { status: 404 });
    return product;
  }
  const { data } = await apiRequest(`/products/${encodeURIComponent(id)}`);
  if (!data || typeof data !== 'object') throw new TypeError('Dữ liệu sản phẩm không hợp lệ.');
  return data;
}
