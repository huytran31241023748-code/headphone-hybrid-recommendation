import { mountHeader } from '../components/site-header.js';
import { showStatus } from '../components/status-panel.js';
import { productCard } from '../components/product-card.js';
import { apiRequest } from '../core/api-client.js';

mountHeader('catalog');
const container = document.querySelector('#catalog-results');
const count = document.querySelector('#product-count');
async function load(query = '') {
  showStatus(container, 'Đang tải danh mục', 'Vui lòng đợi trong giây lát.');
  try {
    const result = await apiRequest(`/products${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    count.textContent = `${result.meta.total} sản phẩm`;
    if (!result.data.length) return showStatus(container, query ? 'Không tìm thấy sản phẩm' : 'Danh mục chưa có dữ liệu', query ? 'Thử lại với tên sản phẩm hoặc thương hiệu khác.' : 'Bộ khung chưa nhập danh mục nghiên cứu. Sản phẩm sẽ xuất hiện sau khi dữ liệu được nhập vào SQLite.');
    const grid = document.createElement('div'); grid.className = 'product-grid';
    for (const product of result.data) grid.append(productCard(product)); container.replaceChildren(grid);
  } catch (error) { count.textContent = ''; showStatus(container, 'Không tải được danh mục', error.message, { error: true }); }
}
document.querySelector('#catalog-search').addEventListener('submit', (event) => { event.preventDefault(); load(document.querySelector('#search-query').value.trim()); });
load();
