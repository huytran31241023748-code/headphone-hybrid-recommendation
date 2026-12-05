import { mountHeader } from '../components/site-header.js';
import { showStatus } from '../components/status-panel.js';
import { productCard } from '../components/product-card.js';
import { fetchProducts } from '../core/products-api.js';
import { getDemoRatingSummary } from '../core/demo-ratings.js';

mountHeader('catalog');

const container = document.querySelector('#catalog-results');
const countEl = document.querySelector('#product-count');
const sourceBadgeEl = document.querySelector('#data-source-badge');
const summaryEl = document.querySelector('#showing-summary');
const paginationEl = document.querySelector('#catalog-pagination');

const searchInput = document.querySelector('#search-query');
const brandSelect = document.querySelector('#filter-brand');
const wearSelect = document.querySelector('#filter-wear');
const connectionSelect = document.querySelector('#filter-connection');
const ancSelect = document.querySelector('#filter-anc');
const priceSelect = document.querySelector('#filter-price');
const sortSelect = document.querySelector('#sort-by');

const PAGE_SIZE = 12;
const demo = new URLSearchParams(location.search).get('demo') === '1';
let allProducts = [];
let filteredProducts = [];
let currentPage = 1;

function populateBrandOptions(products) {
  const brands = [...new Set(products.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  for (const brand of brands) {
    const opt = document.createElement('option');
    opt.value = brand;
    opt.textContent = brand;
    brandSelect.append(opt);
  }
}

function applyFiltersAndRender(resetPage = true) {
  if (resetPage) currentPage = 1;

  const q = searchInput.value.trim().toLowerCase();
  const brand = brandSelect.value;
  const wear = wearSelect.value;
  const conn = connectionSelect.value;
  const anc = ancSelect.value;
  const priceRange = priceSelect.value;
  const sortBy = sortSelect.value;

  filteredProducts = allProducts.filter((item) => {
    if (q) {
      const haystack = `${item.product_id} ${item.name} ${item.brand}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (brand && item.brand !== brand) return false;
    if (wear && (item.wear_type || '').toLowerCase() !== wear.toLowerCase()) return false;
    if (conn && item.connection !== conn && !(item.connection === 'Both' && ['Bluetooth', 'Wired'].includes(conn))) return false;
    if (anc !== '' && String(item.anc) !== anc) return false;

    const price = Number(item.price_vnd) || 0;
    if (priceRange === 'under-500' && price >= 500000) return false;
    if (priceRange === '500-1500' && (price < 500000 || price > 1500000)) return false;
    if (priceRange === '1500-3000' && (price <= 1500000 || price > 3000000)) return false;
    if (priceRange === 'over-3000' && price <= 3000000) return false;

    return true;
  });

  if (sortBy === 'price-asc') {
    filteredProducts.sort((a, b) => (a.price_vnd || 0) - (b.price_vnd || 0));
  } else if (sortBy === 'price-desc') {
    filteredProducts.sort((a, b) => (b.price_vnd || 0) - (a.price_vnd || 0));
  } else if (sortBy === 'battery-desc') {
    filteredProducts.sort((a, b) => (b.battery_hours || 0) - (a.battery_hours || 0));
  }

  countEl.textContent = `${filteredProducts.length} sản phẩm`;
  renderPage();
}

function renderPage() {
  paginationEl.innerHTML = '';

  if (!filteredProducts.length) {
    summaryEl.textContent = '0 sản phẩm phù hợp';
    showStatus(container, allProducts.length ? 'Không tìm thấy sản phẩm phù hợp' : 'Danh mục chưa có dữ liệu', allProducts.length ? 'Thử thay đổi từ khóa hoặc đặt lại bộ lọc.' : 'Chưa có sản phẩm được nhập vào cơ sở dữ liệu.');
    return;
  }

  const totalPages = Math.ceil(filteredProducts.length / PAGE_SIZE);
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filteredProducts.slice(start, start + PAGE_SIZE);

  summaryEl.textContent = `Hiển thị ${start + 1}–${start + pageItems.length} trong số ${filteredProducts.length} sản phẩm`;

  const grid = document.createElement('div');
  grid.className = 'row g-3';
  for (const product of pageItems) {
    const col = document.createElement('div');
    col.className = 'col-sm-6 col-xl-4';
    const ratingSummary = demo
      ? getDemoRatingSummary(product.product_id)
      : { rating_count: product.rating_count, average_rating: product.average_rating };
    col.append(productCard(product, { demo, ratingSummary }));
    grid.append(col);
  }
  container.replaceChildren(grid);

  if (totalPages > 1) {
    const ul = document.createElement('ul');
    ul.className = 'pagination pagination-sm mb-0';

    const createPageItem = (label, page, disabled = false, active = false) => {
      const li = document.createElement('li');
      li.className = `page-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'page-link';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        if (!disabled && !active) {
          currentPage = page;
          renderPage();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
      li.append(btn);
      return li;
    };

    ul.append(createPageItem('‹', currentPage - 1, currentPage === 1));
    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1) {
        ul.append(createPageItem(String(p), p, false, p === currentPage));
      } else if (Math.abs(p - currentPage) === 2) {
        ul.append(createPageItem('...', p, true));
      }
    }
    ul.append(createPageItem('›', currentPage + 1, currentPage === totalPages));
    paginationEl.append(ul);
  }
}

async function initCatalog() {
  showStatus(container, 'Đang tải danh mục', 'Vui lòng đợi trong giây lát.');
  try {
    allProducts = await fetchProducts({ demo });
    sourceBadgeEl.textContent = demo ? 'Dữ liệu minh họa · Không lưu đánh giá' : 'API SQLite';
  } catch (error) {
    countEl.textContent = 'Không tải được';
    sourceBadgeEl.textContent = 'Lỗi kết nối dữ liệu';
    summaryEl.textContent = 'Chưa tải được danh mục';
    showStatus(container, 'Không tải được danh mục', error.message || 'Vui lòng tải lại trang để thử lại.', { error: true });
    return;
  }

  populateBrandOptions(allProducts);
  applyFiltersAndRender(true);
}

document.querySelector('#catalog-search').addEventListener('submit', (event) => {
  event.preventDefault();
  applyFiltersAndRender(true);
});

[brandSelect, wearSelect, connectionSelect, ancSelect, priceSelect, sortSelect].forEach((el) => {
  el.addEventListener('change', () => applyFiltersAndRender(true));
});

document.querySelector('#reset-filters').addEventListener('click', () => {
  searchInput.value = '';
  brandSelect.value = '';
  wearSelect.value = '';
  connectionSelect.value = '';
  ancSelect.value = '';
  priceSelect.value = '';
  sortSelect.value = 'default';
  applyFiltersAndRender(true);
});

initCatalog();
