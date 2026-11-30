import { formatPrice, productImage } from '../core/formatters.js';

export function productCard(product, { reason } = {}) {
  const card = document.createElement('article'); card.className = 'product-card';
  const image = document.createElement('img'); image.src = productImage(product.image_url); image.alt = product.name; image.loading = 'lazy';
  image.addEventListener('error', () => { image.src = '/assets/images/placeholders/headphones.svg'; }, { once: true });
  const body = document.createElement('div'); body.className = 'product-card-body';
  const badge = document.createElement('span'); badge.className = 'data-badge'; badge.textContent = product.data_origin === 'simulated' ? 'Sản phẩm mô phỏng' : product.brand;
  const title = document.createElement('h2'); title.textContent = product.name;
  const price = document.createElement('p'); price.className = 'product-price'; price.textContent = formatPrice(product.price_vnd);
  const link = document.createElement('a'); link.className = 'btn btn-outline-primary'; link.href = `/product-detail.html?id=${encodeURIComponent(product.product_id)}`; link.textContent = 'Xem chi tiết';
  body.append(badge, title, price);
  if (reason) { const p = document.createElement('p'); p.className = 'recommendation-reason'; p.textContent = reason; body.append(p); }
  body.append(link); card.append(image, body); return card;
}
