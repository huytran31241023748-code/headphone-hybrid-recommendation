import { mountHeader } from '../components/site-header.js';
import { showStatus } from '../components/status-panel.js';
import { getAuthState } from '../core/auth-state.js';
import { apiRequest } from '../core/api-client.js';
import { fetchMyRatings } from '../core/ratings-api.js';
import { getDemoRatingsForUser } from '../core/demo-ratings.js';
import { fetchProducts } from '../core/products-api.js';
import { productImage } from '../core/formatters.js';
import { deleteRating, saveRating } from '../core/ratings-api.js';
import { deleteDemoRating, removeDemoRating, saveDemoRating } from '../core/demo-ratings.js';
import { openRatingDeleteDialog, openRatingUpdateDialog } from '../components/rating-form.js';

mountHeader('history');

const root = document.querySelector('#history-app');
const pageSize = 5;
const demo = new URLSearchParams(location.search).get('demo') === '1';

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDate(value) {
  const match = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return 'Chưa có thông tin';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function initials(name) {
  return String(name || '').trim().split(/\s+/).slice(-2)
    .map(part => part.charAt(0)).join('').toLocaleUpperCase('vi-VN') || '?';
}

function showLoadError(error) {
  root.replaceChildren();
  showStatus(root, 'Không tải được dữ liệu tài khoản', error?.message || 'Vui lòng thử tải lại trang.', { error: true });
  const retry = node('button', 'btn btn-outline-primary history-retry', 'Thử lại');
  retry.type = 'button';
  retry.addEventListener('click', loadPage);
  root.append(retry);
}

function renderGuest() {
  root.replaceChildren();
  const panel = node('section', 'history-guest panel');
  panel.append(
    node('span', 'history-guest-icon', '♙'),
    node('h1', '', 'Đăng nhập để xem tài khoản'),
    node('p', 'muted', 'Thông tin tài khoản và lịch sử đánh giá chỉ hiển thị sau khi bạn đăng nhập.'),
  );
  const login = node('a', 'btn btn-primary', 'Đăng nhập');
  login.href = '/login.html';
  panel.append(login);
  root.append(panel);
}

function renderAccountField(label, value, icon) {
  const field = node('div', 'account-overview-field');
  const iconElement = node('span', 'account-overview-icon', icon);
  iconElement.setAttribute('aria-hidden', 'true');
  const content = node('div', 'account-overview-copy');
  content.append(
    node('span', 'account-overview-label', label),
    node('strong', 'account-overview-value', value || 'Chưa có thông tin'),
  );
  field.append(iconElement, content);
  return field;
}

function broadcastRatingUpdate(item) {
  if (!('BroadcastChannel' in window)) return;
  const channel = new BroadcastChannel('headphone-rating-updates');
  channel.postMessage({ type: 'rating-updated', demo, rating: item });
  channel.close();
}

function broadcastRatingDeletion(rating) {
  if (!('BroadcastChannel' in window)) return;
  const channel = new BroadcastChannel('headphone-rating-updates');
  channel.postMessage({ type: 'rating-deleted', demo, rating });
  channel.close();
}

function renderRatingCard(item, user, onDelete) {
  const card = node('article', 'history-rating-card');
  const image = node('img', 'history-product-image');
  image.src = productImage(item.image_url);
  image.alt = item.name || 'Sản phẩm';
  image.loading = 'lazy';
  image.addEventListener('error', () => {
    image.src = '/assets/images/placeholders/headphones.svg';
  }, { once: true });

  const details = node('div', 'history-product-details');
  details.append(
    node('span', 'history-product-brand', item.brand || 'Thương hiệu khác'),
    node('h2', 'history-product-name', item.name || 'Sản phẩm không có tên'),
    node('span', 'history-product-code', `Mã sản phẩm: ${item.product_id}`),
  );

  const rating = node('div', 'history-rating-summary');
  const stars = node('span', 'history-rating-stars', `${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}`);
  stars.setAttribute('role', 'img');
  stars.setAttribute('aria-label', `${item.rating} trên 5 sao`);
  const score = node('strong', 'history-rating-score', `${item.rating}/5`);
  rating.append(stars, score);
  const date = node('time', 'history-rating-date');
  const displayedDate = item.updated_at || item.timestamp;
  date.dateTime = displayedDate;
  date.textContent = `${item.updated_at ? 'Cập nhật' : 'Đánh giá'} ngày ${formatDate(displayedDate)}`;
  rating.append(date);

  const actions = node('div', 'history-rating-actions');
  const productUrl = `/product-detail.html?id=${encodeURIComponent(item.product_id)}${demo ? '&demo=1' : ''}`;
  const view = node('a', 'btn btn-history-view', 'Xem sản phẩm');
  view.href = productUrl;
  const update = node('button', 'btn btn-history-update', 'Cập nhật');
  update.type = 'button';
  update.addEventListener('click', () => openRatingUpdateDialog(item.rating, async nextRating => {
    const saved = demo
      ? saveDemoRating(user, item.product_id, nextRating)
      : await saveRating(item.product_id, nextRating);
    Object.assign(item, saved);
    stars.textContent = `${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}`;
    stars.setAttribute('aria-label', `${item.rating} trên 5 sao`);
    score.textContent = `${item.rating}/5`;
    date.dateTime = item.updated_at || item.timestamp;
    date.textContent = `Cập nhật ngày ${formatDate(date.dateTime)}`;
    broadcastRatingUpdate(item);
  }));
  const deleteButton = node('button', 'btn btn-history-delete', 'Xóa');
  deleteButton.type = 'button';
  deleteButton.setAttribute('aria-label', `Xóa đánh giá ${item.product_id}`);
  deleteButton.addEventListener('click', () => openRatingDeleteDialog(onDelete));
  actions.append(view, update, deleteButton);
  card.append(image, details, rating, actions);
  return card;
}

function renderApplication(user, ratings) {
  root.replaceChildren();
  let activeTab = 'ratings';
  let searchTerm = '';
  let currentPage = 1;
  let refreshRatings = null;

  const layout = node('div', 'history-layout');
  const sidebar = node('aside', 'history-sidebar');
  const accountCard = node('div', 'history-sidebar-account');
  accountCard.append(
    node('span', 'history-avatar', initials(user.full_name)),
    node('strong', 'history-sidebar-name', user.full_name || 'Tài khoản'),
    node('span', 'history-sidebar-email', user.email || ''),
  );
  const tabList = node('nav', 'history-tabs');
  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-label', 'Khu vực tài khoản');
  const overviewTab = node('button', 'history-tab', 'Tổng quan tài khoản');
  overviewTab.type = 'button';
  overviewTab.id = 'account-overview-tab';
  overviewTab.setAttribute('role', 'tab');
  overviewTab.setAttribute('aria-controls', 'account-tabpanel');
  const ratingsTab = node('button', 'history-tab', 'Lịch sử đánh giá');
  ratingsTab.type = 'button';
  ratingsTab.id = 'account-ratings-tab';
  ratingsTab.setAttribute('role', 'tab');
  ratingsTab.setAttribute('aria-controls', 'account-tabpanel');
  tabList.append(overviewTab, ratingsTab);
  const logoutMessage = node('span', 'history-logout-message');
  logoutMessage.setAttribute('role', 'status');
  const logoutButton = node('button', 'history-logout', 'Đăng xuất tài khoản');
  logoutButton.type = 'button';
  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    logoutMessage.textContent = '';
    try {
      await apiRequest('/auth/logout', { method: 'POST', body: {} });
      window.location.assign('/login.html');
    } catch (error) {
      logoutMessage.textContent = error.message || 'Chưa đăng xuất được. Vui lòng thử lại.';
      logoutButton.disabled = false;
    }
  });
  sidebar.append(accountCard, tabList, logoutButton, logoutMessage);

  const content = node('section', 'history-content');
  const breadcrumb = node('p', 'history-breadcrumb', 'Tài khoản  /  Lịch sử đánh giá');
  const title = node('h1', 'history-title');
  const description = node('p', 'history-description');
  const panel = node('div', 'history-tabpanel');
  panel.id = 'account-tabpanel';
  panel.setAttribute('role', 'tabpanel');
  content.append(breadcrumb, title, description, panel);
  layout.append(sidebar, content);
  root.append(layout);

  function renderOverview() {
    title.textContent = 'Tổng quan tài khoản';
    breadcrumb.textContent = 'Tài khoản  /  Tổng quan tài khoản';
    description.textContent = 'Thông tin hồ sơ tài khoản đang đăng nhập.';
    const fields = node('div', 'account-overview-grid');
    fields.append(
      renderAccountField('Tên đăng nhập / tên hiển thị', user.full_name, '◉'),
      renderAccountField('Gmail', user.email, '@'),
      renderAccountField('Ngày tạo tài khoản', formatDate(user.created_at), '▦'),
    );
    panel.replaceChildren(fields);
  }

  function renderRatings() {
    title.textContent = 'Lịch sử đánh giá';
    breadcrumb.textContent = 'Tài khoản  /  Lịch sử đánh giá';
    description.textContent = demo
      ? 'Các đánh giá demo của tài khoản này trong phiên hiện tại.'
      : 'Các đánh giá 1–5 sao đã được lưu theo tài khoản của bạn.';

    const toolbar = node('div', 'history-toolbar');
    const searchLabel = node('label', 'visually-hidden', 'Tìm theo tên hoặc mã sản phẩm');
    searchLabel.htmlFor = 'history-search';
    const search = node('input', 'form-control history-search');
    search.id = 'history-search';
    search.type = 'search';
    search.placeholder = 'Tìm theo tên hoặc mã sản phẩm';
    search.value = searchTerm;
    const count = node('span', 'history-rating-count');
    toolbar.append(searchLabel, search, count);

    const list = node('div', 'history-list');
    const pagination = node('div', 'history-pagination');
    const previous = node('button', 'btn btn-history-page', 'Trước');
    previous.type = 'button';
    const pageLabel = node('span', 'history-page-label');
    const next = node('button', 'btn btn-history-page', 'Sau');
    next.type = 'button';
    pagination.append(previous, pageLabel, next);
    panel.replaceChildren(toolbar, list, pagination);

    function renderRows() {
      const filtered = ratings.filter(item => {
        const query = searchTerm.trim().toLocaleLowerCase('vi-VN');
        return !query || [item.name, item.brand, item.product_id]
          .some(value => String(value || '').toLocaleLowerCase('vi-VN').includes(query));
      });
      const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
      currentPage = Math.min(currentPage, pageCount);
      count.textContent = `${filtered.length} đánh giá`;
      list.replaceChildren();
      if (!filtered.length) {
        const empty = node('section', 'history-empty');
        empty.append(
          node('span', 'history-empty-icon', '☆'),
          node('h2', '', searchTerm ? 'Không tìm thấy đánh giá phù hợp' : 'Bạn chưa đánh giá sản phẩm nào'),
          node('p', 'muted', searchTerm
            ? 'Thử tìm bằng tên sản phẩm hoặc mã sản phẩm khác.'
            : 'Khi bạn đánh giá sản phẩm, thông tin sẽ xuất hiện tại đây.'),
        );
        list.append(empty);
        pagination.hidden = true;
        return;
      }

      const start = (currentPage - 1) * pageSize;
      for (const item of filtered.slice(start, start + pageSize)) {
        list.append(renderRatingCard(item, user, async () => {
          const deleted = demo
            ? deleteDemoRating(user, item.product_id)
            : await deleteRating(item.product_id);
          const index = ratings.indexOf(item);
          if (index !== -1) ratings.splice(index, 1);
          broadcastRatingDeletion({ user_id: user.user_id, ...deleted });
          renderRows();
        }));
      }
      pagination.hidden = pageCount <= 1;
      pageLabel.textContent = `Trang ${currentPage} / ${pageCount}`;
      previous.disabled = currentPage <= 1;
      next.disabled = currentPage >= pageCount;
    }

    refreshRatings = renderRows;
    search.addEventListener('input', () => {
      searchTerm = search.value;
      currentPage = 1;
      renderRows();
    });
    previous.addEventListener('click', () => {
      currentPage -= 1;
      renderRows();
    });
    next.addEventListener('click', () => {
      currentPage += 1;
      renderRows();
    });
    renderRows();
  }

  function selectTab(tab) {
    activeTab = tab;
    for (const [button, selected] of [[overviewTab, tab === 'overview'], [ratingsTab, tab === 'ratings']]) {
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', activeTab === 'overview' ? overviewTab.id : ratingsTab.id);
    if (activeTab === 'overview') renderOverview();
    else renderRatings();
  }

  overviewTab.addEventListener('click', () => selectTab('overview'));
  ratingsTab.addEventListener('click', () => selectTab('ratings'));
  selectTab(activeTab);

  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel('headphone-rating-updates');
    channel.addEventListener('message', event => {
      const update = event.data;
      if (update?.type !== 'rating-deleted' || update.demo !== demo
        || update.rating?.user_id !== user.user_id) return;
      const index = ratings.findIndex(item => item.product_id === update.rating.product_id);
      if (index === -1) return;
      if (demo) {
        removeDemoRating(user.user_id, update.rating.product_id);
      }
      ratings.splice(index, 1);
      refreshRatings?.();
    });
  }
}

async function loadPage() {
  root.replaceChildren();
  showStatus(root, 'Đang tải tài khoản', 'Đang lấy thông tin tài khoản và lịch sử đánh giá.');
  try {
    const auth = await getAuthState();
    if (!auth.authenticated || !auth.user) {
      renderGuest();
      return;
    }
    let ratings;
    if (demo) {
      const demoRatings = getDemoRatingsForUser(auth.user);
      const products = await fetchProducts({ demo: true });
      const productsById = new Map(products.map(product => [product.product_id, product]));
      ratings = demoRatings.map(rating => {
        const product = productsById.get(rating.product_id);
        if (!product) throw new TypeError(`Không tìm thấy sản phẩm demo ${rating.product_id}.`);
        return { ...product, ...rating };
      });
    } else {
      ratings = await fetchMyRatings();
    }
    if (!Array.isArray(ratings)) throw new TypeError('Dữ liệu lịch sử đánh giá không hợp lệ.');
    renderApplication(auth.user, ratings);
  } catch (error) {
    showLoadError(error);
  }
}

loadPage();
