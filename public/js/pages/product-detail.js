import { mountHeader } from '../components/site-header.js';
import { showStatus } from '../components/status-panel.js';
import { mountRatingForm } from '../components/rating-form.js';
import { fetchProduct } from '../core/products-api.js';
import { formatPrice, productImage } from '../core/formatters.js';
import { removeDemoRating, saveDemoRating } from '../core/demo-ratings.js';

mountHeader('catalog');

const root = document.querySelector('#product-content');
const codeBadge = document.querySelector('#product-code-badge');
const id = new URLSearchParams(location.search).get('id');
const demo = new URLSearchParams(location.search).get('demo') === '1';
const catalogBackLink = document.querySelector('#catalog-back-link');
if (catalogBackLink && demo) catalogBackLink.href = '/?demo=1';

function renderProductDetail(product) {
  document.title = `${product.name} | Tai nghe`;
  if (codeBadge) codeBadge.textContent = `MÃ SẢN PHẨM: ${product.product_id}`;

  const card = document.createElement('section');
  card.className = 'detail-card mb-4';

  const row = document.createElement('div');
  row.className = 'row g-4 align-items-start';

  // Cột ảnh sản phẩm bên trái
  const leftCol = document.createElement('div');
  leftCol.className = 'col-lg-5';

  const imgBox = document.createElement('div');
  imgBox.className = 'detail-image-box';

  const image = document.createElement('img');
  image.src = productImage(product.image_url);
  image.alt = product.name;
  image.addEventListener('error', () => {
    image.src = '/assets/images/placeholders/headphones.svg';
  }, { once: true });

  imgBox.append(image);
  leftCol.append(imgBox);

  // Cột thông tin & thông số bên phải
  const rightCol = document.createElement('div');
  rightCol.className = 'col-lg-7';

  const topPill = document.createElement('span');
  topPill.className = 'badge bg-primary-subtle text-primary-emphasis mb-2 px-3 py-2';
  topPill.textContent = `${product.brand || 'Tai nghe'} • ${product.wear_type || 'Tiêu chuẩn'}`;

  const heading = document.createElement('h1');
  heading.className = 'h2 fw-bold mb-2';
  heading.textContent = product.name;

  const priceRow = document.createElement('div');
  priceRow.className = 'product-price-row d-flex align-items-baseline gap-2 mb-4';

  const price = document.createElement('span');
  price.className = 'h3 fw-bold text-primary mb-0';
  price.textContent = formatPrice(product.price_vnd);

  const priceNote = document.createElement('span');
  priceNote.className = 'small text-secondary';
  priceNote.textContent = product.data_origin === 'simulated' ? 'Giá mô phỏng' : 'Giá tham khảo';

  const ratingOverview = document.createElement('a');
  ratingOverview.className = 'product-rating-overview';
  ratingOverview.href = '#product-ratings';
  ratingOverview.textContent = 'Đang tải điểm đánh giá…';
  priceRow.append(price, priceNote, ratingOverview);

  // Lưới 6 thẻ thông số mini
  const specsGrid = document.createElement('div');
  specsGrid.className = 'row g-2 mb-4';

  const specList = [
    ['Thương hiệu', product.brand],
    ['Kiểu đeo', product.wear_type],
    ['Kết nối', product.connection],
    ['Chống ồn (ANC)', product.anc === 1 ? 'Có chống ồn chủ động' : product.anc === 0 ? 'Không' : 'Chưa có thông tin'],
    ['Thời lượng pin', product.battery_hours == null ? 'Chưa có thông tin / Không áp dụng' : `${product.battery_hours} giờ`],
    ['Kháng nước & Mic', `${product.water_resistance || 'Chưa có thông tin'} • Mic: ${!product.microphone || product.microphone === 'Unknown' ? 'Chưa có thông tin' : product.microphone}`]
  ];

  for (const [label, value] of specList) {
    const itemCol = document.createElement('div');
    itemCol.className = 'col-sm-6';

    const box = document.createElement('div');
    box.className = 'spec-mini-box';

    const dt = document.createElement('div');
    dt.className = 'spec-mini-label';
    dt.textContent = label;

    const dd = document.createElement('div');
    dd.className = 'spec-mini-value';
    dd.textContent = value ?? 'Chưa có thông tin';

    box.append(dt, dd);
    itemCol.append(box);
    specsGrid.append(itemCol);
  }

  const descTitle = document.createElement('h2');
  descTitle.className = 'h6 fw-bold mb-2';
  descTitle.textContent = 'Đặc tính & Mô tả sản phẩm';

  const description = document.createElement('p');
  description.className = 'text-secondary mb-0';
  description.textContent = product.description || 'Chưa có mô tả chi tiết cho sản phẩm này.';

  rightCol.append(topPill, heading, priceRow, specsGrid, descTitle, description);

  if (product.color) {
    const colorNote = document.createElement('p');
    colorNote.className = 'small text-secondary mt-3 mb-0';
    colorNote.textContent = `Màu sắc phiên bản: ${product.color}`;
    rightCol.append(colorNote);
  }

  if (product.data_origin === 'simulated') {
    const note = document.createElement('p');
    note.className = 'inline-note mt-3 mb-0';
    note.textContent = 'Thông tin sản phẩm được mô phỏng cho nghiên cứu; ảnh là hình minh họa.';
    rightCol.append(note);
  }

  row.append(leftCol, rightCol);
  card.append(row);

  // Khu vực đánh giá 1-5 sao dành cho Yến
  const ratingSection = document.createElement('section');
  ratingSection.className = 'detail-card';
  ratingSection.id = 'product-ratings';
  ratingSection.dataset.productId = product.product_id;
  const updateRatingOverview = summary => {
    const count = summary.rating_count;
    const average = count ? summary.average_rating.toFixed(1) : '0.0';
    const countLabel = count === 1 ? '1 lượt đánh giá' : `${count} lượt đánh giá`;
    ratingOverview.textContent = `${average} điểm · ${countLabel}`;
    ratingOverview.setAttribute('aria-label', `Điểm trung bình ${average}, ${countLabel}`);
  };
  const mountRatings = () => mountRatingForm(ratingSection, {
    demo,
    productId: product.product_id,
    onSummary: updateRatingOverview,
    onDeleted(rating) {
      if (!('BroadcastChannel' in window)) return;
      const channel = new BroadcastChannel('headphone-rating-updates');
      channel.postMessage({ type: 'rating-deleted', demo, rating });
      channel.close();
    },
  });
  mountRatings();
  root.replaceChildren(card, ratingSection);
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel('headphone-rating-updates');
    channel.addEventListener('message', async event => {
      const update = event.data;
      if (update?.demo !== demo || update.rating?.product_id !== product.product_id) return;
      if (update.type === 'rating-updated' && demo) {
        saveDemoRating({
          user_id: update.rating.user_id,
          full_name: update.rating.full_name,
        }, product.product_id, update.rating.rating, update.rating);
      } else if (update.type === 'rating-deleted' && demo) {
        removeDemoRating(update.rating.user_id, product.product_id);
      } else if (update.type !== 'rating-updated' && update.type !== 'rating-deleted') {
        return;
      }
      await mountRatings();
    });
  }
  if (location.hash === '#product-ratings') {
    ratingSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

async function load() {
  if (!id) {
    return showStatus(root, 'Chưa chọn sản phẩm', 'Mở một sản phẩm từ trang danh mục để xem chi tiết.');
  }

  try {
    return renderProductDetail(await fetchProduct(id, { demo }));
  } catch (error) {
    showStatus(root, error.status === 404 ? 'Không tìm thấy sản phẩm' : 'Không tải được sản phẩm', error.message || 'Vui lòng tải lại trang để thử lại.', { error: true });
  }
}

load();
