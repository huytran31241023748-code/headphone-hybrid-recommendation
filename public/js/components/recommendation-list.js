// Hiển thị khu vực "Gợi ý dành cho bạn" theo từng trạng thái.
// Giữ đúng thứ tự backend trả về, không tự xếp hạng lại và không hiện điểm thuật toán.
import { productCard } from './product-card.js';
import { showStatus } from './status-panel.js';

const MAX_ITEMS = 5;

function actionLink(href, label) {
  const link = document.createElement('a');
  link.className = 'btn btn-primary recommendation-action';
  link.href = href;
  link.textContent = label;
  return link;
}

function appendToPanel(container, element) {
  container.querySelector('.status-panel')?.append(element);
}

function note(text) {
  const p = document.createElement('p');
  p.className = 'inline-note';
  p.textContent = text;
  return p;
}

function cardGrid(items, demo) {
  const grid = document.createElement('div');
  grid.className = 'recommendation-grid';
  for (const item of items.slice(0, MAX_ITEMS)) grid.append(productCard(item, { reason: item.reason, demo }));
  return grid;
}

export function renderLoading(container) {
  const wrapper = document.createElement('div');
  wrapper.setAttribute('role', 'status');
  const text = document.createElement('p');
  text.className = 'muted';
  text.textContent = 'Đang tải gợi ý...';
  const grid = document.createElement('div');
  grid.className = 'recommendation-grid';
  grid.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < MAX_ITEMS; i++) {
    const skeleton = document.createElement('div');
    skeleton.className = 'recommendation-skeleton';
    grid.append(skeleton);
  }
  wrapper.append(text, grid);
  container.replaceChildren(wrapper);
}

export function renderGuest(container) {
  showStatus(container, 'Đăng nhập để xem gợi ý dành cho bạn', 'Gợi ý được tạo từ những sản phẩm bạn đã đánh giá, vì vậy cần đăng nhập để hệ thống biết lịch sử đánh giá của bạn.');
  appendToPanel(container, actionLink('/login.html', 'Đăng nhập'));
}

export function renderInsufficientHistory(container) {
  showStatus(container, 'Bạn chưa có đủ đánh giá để nhận gợi ý riêng', 'Hãy chấm sao một vài mẫu tai nghe bạn đã dùng, hệ thống sẽ gợi ý những mẫu phù hợp với bạn.');
  appendToPanel(container, actionLink('/', 'Xem danh mục'));
}

export function renderError(container, message, onRetry) {
  showStatus(container, 'Không tải được gợi ý', message || 'Đã có lỗi xảy ra. Vui lòng thử lại.', { error: true });
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-outline-primary recommendation-action';
  button.textContent = 'Thử lại';
  button.addEventListener('click', onRetry);
  appendToPanel(container, button);
}

export function renderRecommendations(container, { status, items = [] }, { demo = false } = {}) {
  if (status === 'insufficient_history') return renderInsufficientHistory(container);
  if (!items.length) {
    return showStatus(container, 'Chưa có sản phẩm gợi ý', 'Hiện không có ứng viên được trả về. Bạn có thể xem danh mục hoặc thử lại sau.');
  }

  const parts = [];
  if (status === 'fallback') {
    parts.push(note('Đây chưa phải gợi ý riêng cho bạn. Hãy đánh giá thêm sản phẩm để nhận gợi ý phù hợp hơn.'));
  } else if (items.length < MAX_ITEMS) {
    parts.push(note(`Hiện có ${items.length} sản phẩm phù hợp với bạn. Đánh giá thêm sản phẩm để nhận thêm gợi ý.`));
  }
  parts.push(cardGrid(items, demo));
  container.replaceChildren(...parts);
}
