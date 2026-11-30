import { productCard } from './product-card.js';
import { showStatus } from './status-panel.js';

export function renderRecommendations(container, { items, status }) {
  if (!items.length) return showStatus(container, 'Chưa có gợi ý', 'Hệ thống chưa trả về sản phẩm phù hợp.');
  const grid = document.createElement('div'); grid.className = 'product-grid';
  for (const item of items) grid.append(productCard(item, { reason: item.reason }));
  container.replaceChildren();
  if (status === 'fallback') {
    const note = document.createElement('p'); note.className = 'inline-note'; note.textContent = 'Danh sách dự phòng: chưa đủ dữ liệu để cá nhân hóa.'; container.append(note);
  }
  container.append(grid);
}
