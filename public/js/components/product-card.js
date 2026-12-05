import { formatPrice, productImage } from '../core/formatters.js';

export function productCard(product, { reason, demo = false, ratingSummary } = {}) {
  const card = document.createElement('article');
  card.className = 'product-card h-100 d-flex flex-column';

  const thumb = document.createElement('div');
  thumb.className = 'product-card-thumb';

  const badge = document.createElement('span');
  badge.className = 'product-card-badge-top';
  badge.textContent = product.anc === 1 ? `${product.wear_type || 'Tai nghe'} · ANC` : (product.wear_type || 'Tai nghe');

  const img = document.createElement('img');
  img.src = productImage(product.image_url);
  img.alt = product.name;
  img.loading = 'lazy';
  img.addEventListener('error', () => {
    img.src = '/assets/images/placeholders/headphones.svg';
  }, { once: true });

  thumb.append(badge, img);
  const ratingCount = Number(ratingSummary?.rating_count);
  const averageRating = Number(ratingSummary?.average_rating);
  const hasRatings = ratingCount > 0 && Number.isFinite(averageRating);
  if (hasRatings || ratingCount === 0) {
    const rating = document.createElement('span');
    rating.className = `product-card-rating-badge ${hasRatings ? 'is-rated' : 'is-unrated'}`;
    rating.setAttribute('role', 'img');
    rating.setAttribute('aria-label', hasRatings
      ? `Điểm trung bình ${averageRating.toFixed(1)}`
      : 'Chưa ghi nhận đánh giá');
    const star = document.createElement('span');
    star.className = 'product-card-rating-icon';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = hasRatings ? '★' : '☆';
    const score = document.createElement('span');
    score.textContent = hasRatings ? averageRating.toFixed(1) : 'Chưa đánh giá';
    rating.append(star, score);
    thumb.append(rating);
  }

  const body = document.createElement('div');
  body.className = 'p-3 d-flex flex-column flex-grow-1';

  const brand = document.createElement('div');
  brand.className = 'product-card-brand mb-1';
  brand.textContent = product.brand || 'Thương hiệu khác';

  const title = document.createElement('h2');
  title.className = 'product-card-title mb-2';
  title.textContent = product.name;

  const specs = document.createElement('div');
  specs.className = 'product-card-specs mb-3';
  const specItems = [
    product.connection,
    product.battery_hours ? `${product.battery_hours} giờ pin` : null,
    product.water_resistance && product.water_resistance !== 'Không' ? product.water_resistance : null
  ].filter(Boolean);
  specs.textContent = specItems.join(' • ') || 'Thông số tiêu chuẩn';

  body.append(brand, title, specs);

  if (product.data_origin === 'simulated') {
    const origin = document.createElement('p');
    origin.className = 'data-badge align-self-start';
    origin.textContent = 'Dữ liệu mô phỏng';
    body.append(origin);
  }

  // Giữ nguyên slot hiển thị lý do gợi ý cho phần việc của Quyên
  if (reason) {
    const p = document.createElement('p');
    p.className = 'recommendation-reason small text-primary bg-primary-subtle rounded-2 px-2 py-1 mb-3';
    p.textContent = reason;
    body.append(p);
  }

  const footer = document.createElement('div');
  footer.className = 'mt-auto pt-2 border-top d-flex align-items-center justify-content-between';

  const priceWrap = document.createElement('div');
  const priceLabel = document.createElement('div');
  priceLabel.className = 'text-secondary';
  priceLabel.style.fontSize = '0.7rem';
  priceLabel.textContent = product.data_origin === 'simulated' ? 'Giá mô phỏng' : 'Giá tham khảo';

  const price = document.createElement('div');
  price.className = 'fw-bold text-dark';
  price.textContent = formatPrice(product.price_vnd);
  priceWrap.append(priceLabel, price);

  const link = document.createElement('a');
  link.className = 'btn btn-card-detail';
  link.href = `/product-detail.html?id=${encodeURIComponent(product.product_id)}${demo ? '&demo=1' : ''}`;
  link.textContent = 'Xem chi tiết →';

  footer.append(priceWrap, link);
  body.append(footer);
  card.append(thumb, body);

  return card;
}
