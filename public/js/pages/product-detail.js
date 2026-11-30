import { mountHeader } from '../components/site-header.js';
import { showStatus } from '../components/status-panel.js';
import { mountRatingForm } from '../components/rating-form.js';
import { apiRequest } from '../core/api-client.js';
import { formatPrice, productImage } from '../core/formatters.js';

mountHeader('catalog');
const root = document.querySelector('#product-content');
const id = new URLSearchParams(location.search).get('id');
async function load() {
  if (!id) return showStatus(root, 'Chưa chọn sản phẩm', 'Mở một sản phẩm từ trang danh mục để xem chi tiết.');
  try {
    const { data: product } = await apiRequest(`/products/${encodeURIComponent(id)}`);
    document.title = `${product.name} | Tai nghe`;
    const layout = document.createElement('div'); layout.className = 'detail-layout';
    const image = document.createElement('img'); image.src = productImage(product.image_url); image.alt = product.name; image.className = 'detail-image';
    image.addEventListener('error', () => { image.src = '/assets/images/placeholders/headphones.svg'; }, { once: true });
    const panel = document.createElement('section'); panel.className = 'panel';
    const heading = document.createElement('h1'); heading.textContent = product.name;
    const price = document.createElement('p'); price.className = 'product-price'; price.textContent = formatPrice(product.price_vnd);
    const description = document.createElement('p'); description.textContent = product.description;
    const specs = document.createElement('dl'); specs.className = 'detail-specs';
    for (const [label, value] of [['Thương hiệu',product.brand],['Kiểu đeo',product.wear_type],['Kết nối',product.connection],['Chống ồn chủ động',product.anc === 1 ? 'Có' : 'Không'],['Microphone',product.microphone],['Pin (giờ)',product.battery_hours],['Kháng nước',product.water_resistance]]) {
      const dt = document.createElement('dt'); dt.textContent = label; const dd = document.createElement('dd'); dd.textContent = value ?? 'Chưa có thông tin / không áp dụng'; specs.append(dt,dd);
    }
    panel.append(heading,price,description,specs);
    if (product.data_origin === 'simulated') { const note = document.createElement('p'); note.className = 'inline-note'; note.textContent = 'Thông tin sản phẩm được mô phỏng cho nghiên cứu; ảnh là hình minh họa.'; panel.append(note); }
    layout.append(image,panel); root.replaceChildren(layout);
    const rating = document.createElement('section'); root.append(rating); mountRatingForm(rating);
  } catch (error) { showStatus(root, 'Không mở được sản phẩm', error.message, { error: true }); }
}
load();
