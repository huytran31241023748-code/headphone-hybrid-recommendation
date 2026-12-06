import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { fetchProducts, fetchProduct } from '../public/js/core/products-api.js';

test('an empty real API stays empty, without substituting demo products', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, async json() { return { success: true, data: [] }; } }));
  assert.deepEqual(await fetchProducts(), []);
});

test('network errors and product 404 errors propagate without a demo fallback', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(fetchProducts(), /Failed to fetch/);
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 404, async json() { return { success: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy sản phẩm.' } }; } }));
  await assert.rejects(fetchProduct('HP001'), error => error.status === 404);
});

test('explicit demo mode labels all 150 products and makes no API requests', async t => {
  t.mock.method(globalThis, 'fetch', async () => { assert.fail('Demo must not call the real API'); });
  const products = await fetchProducts({ demo: true });
  assert.equal(products.length, 150);
  assert.ok(products.every(p => p.data_origin === 'simulated'));
  assert.equal((await fetchProduct('HP001', { demo: true })).product_id, 'HP001');
});

function node(tagName = 'div') {
  const element = { tagName, value: '', textContent: '', children: [], handlers: {}, style: {}, dataset: {}, attributes: {}, className: '' };
  element.classList = {
    add(...names) {
      const classes = new Set(element.className.split(/\s+/).filter(Boolean));
      names.forEach(name => classes.add(name));
      element.className = [...classes].join(' ');
    },
    remove(...names) {
      const classes = new Set(element.className.split(/\s+/).filter(Boolean));
      names.forEach(name => classes.delete(name));
      element.className = [...classes].join(' ');
    },
    toggle(name, force) {
      const classes = new Set(element.className.split(/\s+/).filter(Boolean));
      const shouldAdd = force === undefined ? !classes.has(name) : force;
      if (shouldAdd) classes.add(name);
      else classes.delete(name);
      element.className = [...classes].join(' ');
      return shouldAdd;
    },
    contains(name) { return element.className.split(/\s+/).includes(name); },
  };
  Object.assign(element, {
    append(...items) {
      for (const item of items) {
        item.parentNode = this;
        this.children.push(item);
      }
    },
    replaceChildren(...items) { this.children = items; },
    addEventListener(event, handler) { this.handlers[event] = handler; },
    setAttribute(name, value) { this.attributes[name] = value; },
    focus() {},
    remove() {
      if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this);
    },
  });
  return element;
}

async function ratingFormContext({ authenticated = false, demo = false, summary } = {}) {
  const values = new Map();
  const sessionStorage = {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    removeItem(key) { values.delete(key); },
  };
  const body = node('body');
  let realSaveCalls = 0;
  let currentUser = authenticated ? { user_id: 'WEB_test', full_name: 'Nguyễn' } : null;
  const context = vm.createContext({
    document: { createElement: node, body },
    location: { pathname: '/product-detail.html', search: '?id=HP001' },
    URLSearchParams,
    window: { sessionStorage },
    getAuthState: async () => ({ authenticated: Boolean(currentUser), user: currentUser }),
    fetchRatingSummary: async () => summary ?? {
      product_id: 'HP001', average_rating: null, rating_count: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, current_rating: null,
    },
    saveRating: async () => { realSaveCalls++; },
  });
  const demoRatingsSource = readFileSync(new URL('../public/js/core/demo-ratings.js', import.meta.url), 'utf8')
    .replace(/^export /gm, '');
  vm.runInContext(demoRatingsSource, context);
  const source = readFileSync(new URL('../public/js/components/rating-form.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
  vm.runInContext(source, context);
  const container = node();
  await context.mountRatingForm(container, { productId: 'HP001', demo });
  container.sessionStorageValues = values;
  container.realSaveCalls = () => realSaveCalls;
  container.saveDemoRating = (user, productId, rating) => context.saveDemoRating(user, productId, rating);
  container.getDemoRatingsForUser = user => context.getDemoRatingsForUser(user);
  container.setAuthenticatedUser = user => { currentUser = user; };
  container.remountRatingForm = () => context.mountRatingForm(container, { productId: 'HP001', demo });
  container.body = body;
  container.submitForm = async () => {
    const form = descendants(container).find(element => element.tagName === 'form');
    await form.handlers.submit({ preventDefault() {} });
  };
  return container;
}

function descendants(root) {
  return [root, ...root.children.flatMap(descendants)];
}

async function pageContext(page, options = {}) {
  const nodes = new Map();
  const select = id => { if (!nodes.has(id)) nodes.set(id, node()); return nodes.get(id); };
  const statuses = [];
  let mountedRatings = 0;
  const cards = [];
  const context = vm.createContext({
    URLSearchParams, location: { search: options.search || '' },
    window: { scrollTo() {} },
    document: { querySelector: select, createElement: node },
    getDemoRatingSummary: options.getDemoRatingSummary || (() => null),
    mountHeader() {},
    mountRatingForm(_container, options) {
      mountedRatings++;
      options.onSummary?.({
        product_id: 'HP001', average_rating: null, rating_count: 0,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, current_rating: null,
      });
    },
    showStatus(_container, title, message) { statuses.push({ title, message }); },
    productCard(product, opts) {
      const card = { ...node(), product, opts };
      cards.push(card);
      return card;
    },
    formatPrice: String, productImage: value => value || '/placeholder.svg',
    fetchProducts: options.fetchProducts || (async () => options.products || []),
    fetchProduct: options.fetchProduct || (async () => options.product),
  });
  const source = readFileSync(new URL(`../public/js/pages/${page}.js`, import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '');
  vm.runInContext(source, context);
  await setImmediate();
  await setImmediate();
  return { select, statuses, cards, get mountedRatings() { return mountedRatings; } };
}

function productCardFactory() {
  const context = vm.createContext({
    document: { createElement: node },
    formatPrice: value => String(value),
    productImage: value => value || '/placeholder.svg',
  });
  const source = readFileSync(new URL('../public/js/components/product-card.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
  vm.runInContext(source, context);
  return context.productCard;
}

test('wired and bluetooth filters include Both products and keep explicit Both filtering', async () => {
  const products = ['Wired', 'Bluetooth', 'Both'].map((connection, i) => ({ product_id: `HP00${i + 1}`, name: connection, connection }));
  const ui = await pageContext('catalog', { products });
  for (const [connection, count] of [['Wired', 2], ['Bluetooth', 2], ['Both', 1]]) {
    ui.select('#filter-connection').value = connection;
    ui.select('#filter-connection').handlers.change();
    assert.equal(ui.select('#product-count').textContent, `${count} sản phẩm`);
  }
});

test('demo catalog passes rating history into cards without changing card links', async () => {
  const product = { product_id: 'HP001', name: 'Test headset', data_origin: 'simulated' };
  const ui = await pageContext('catalog', {
    search: '?demo=1',
    products: [product],
    getDemoRatingSummary: productId => productId === 'HP001'
      ? { average_rating: 4.5, rating_count: 2 }
      : null,
  });
  assert.deepEqual(ui.cards[0].opts.ratingSummary, { average_rating: 4.5, rating_count: 2 });
  assert.equal(ui.cards[0].opts.demo, true);
});

test('real catalog passes API rating summaries into product cards', async () => {
  const products = [
    { product_id: 'HP001', name: 'Rated headset', rating_count: 2, average_rating: 4.5 },
    { product_id: 'HP002', name: 'Unrated headset', rating_count: 0, average_rating: null },
  ];
  const ui = await pageContext('catalog', { products });
  assert.deepEqual(JSON.parse(JSON.stringify(ui.cards.map(card => card.opts.ratingSummary))), [
    { rating_count: 2, average_rating: 4.5 },
    { rating_count: 0, average_rating: null },
  ]);
  assert.ok(ui.cards.every(card => card.opts.demo === false));
});

test('product card highlights rated and unrated products on the image', () => {
  const createCard = productCardFactory();
  const product = { product_id: 'HP001', name: 'Test headset', price_vnd: 100000 };
  const card = createCard(product, {
    demo: true,
    ratingSummary: { average_rating: 4.5, rating_count: 2 },
  });
  const elements = descendants(card);
  const rating = elements.find(element => element.className === 'product-card-rating-badge is-rated');
  assert.ok(rating);
  assert.equal(rating.parentNode.className, 'product-card-thumb');
  assert.equal(descendants(rating).map(element => element.textContent).join(' ').trim(), '★ 4.5');
  assert.equal(rating.attributes['aria-label'], 'Điểm trung bình 4.5');
  assert.equal(elements.find(element => element.tagName === 'a').href, '/product-detail.html?id=HP001&demo=1');

  const unrated = createCard(product, { demo: true, ratingSummary: { average_rating: null, rating_count: 0 } });
  const unratedBadge = descendants(unrated).find(element => element.className === 'product-card-rating-badge is-unrated');
  assert.ok(unratedBadge);
  assert.equal(descendants(unratedBadge).map(element => element.textContent).join(' ').trim(), '☆ Chưa đánh giá');

  const unknown = createCard(product, { demo: false });
  assert.equal(descendants(unknown).some(element => element.className.startsWith('product-card-rating-badge')), false);
});

test('empty catalogs and catalog API failures display distinct states', async () => {
  const empty = await pageContext('catalog');
  assert.equal(empty.statuses.at(-1).title, 'Danh mục chưa có dữ liệu');
  const failed = await pageContext('catalog', { fetchProducts: async () => { throw new Error('Network failure'); } });
  assert.equal(failed.statuses.at(-1).title, 'Không tải được danh mục');
});

test('missing product errors display an error without mounting rating controls', async () => {
  const ui = await pageContext('product-detail', { search: '?id=HP001', fetchProduct: async () => { throw Object.assign(new Error('Missing'), { status: 404 }); } });
  assert.equal(ui.statuses.at(-1).title, 'Không tìm thấy sản phẩm');
  assert.equal(ui.mountedRatings, 0);
});

test('demo product details mount the demo-aware rating component', async () => {
  const ui = await pageContext('product-detail', { search: '?id=HP001&demo=1', product: { product_id: 'HP001', name: 'Demo', data_origin: 'simulated' } });
  assert.equal(ui.mountedRatings, 1);
});

test('product overview shows zero average and count when no ratings exist', async () => {
  const ui = await pageContext('product-detail', {
    search: '?id=HP001',
    product: { product_id: 'HP001', name: 'Test' },
  });
  const text = element => [element.textContent, ...element.children.map(text)].join(' ');
  assert.match(text(ui.select('#product-content')), /0\.0 điểm · 0 lượt đánh giá/);
});

test('missing specifications remain unknown and zero battery hours remain zero', async () => {
  const ui = await pageContext('product-detail', { search: '?id=HP001', product: { product_id: 'HP001', name: 'Test', battery_hours: 0, microphone: 'Unknown' } });
  const text = element => [element.textContent, ...element.children.map(text)].join(' ');
  const rendered = text(ui.select('#product-content'));
  assert.match(rendered, /0 giờ/);
  assert.match(rendered, /Mic: Chưa có thông tin/);
  assert.doesNotMatch(rendered, /Mic: Có/);
  assert.equal(ui.mountedRatings, 1);
});

test('guest rating state has no selectable stars and empty data shows zero totals', async () => {
  const container = await ratingFormContext();
  const elements = descendants(container);
  assert.equal(elements.filter(element => element.type === 'radio').length, 0);
  assert.equal(elements.some(element => element.textContent === '0.0'), true);
  assert.equal(elements.some(element => element.textContent === '0 đánh giá'), true);
  assert.match(elements.map(element => element.textContent).join(' '), /Chưa có đánh giá nào/);
  assert.match(elements.map(element => element.textContent).join(' '), /Đăng nhập để đánh giá/);
});

test('signed-in user gets star-only rating controls when product has no ratings', async () => {
  const container = await ratingFormContext({ authenticated: true });
  const elements = descendants(container);
  assert.equal(elements.filter(element => element.type === 'radio').length, 5);
  assert.equal(elements.some(element => element.tagName === 'textarea'), false);
  assert.match(elements.map(element => element.textContent).join(' '), /Chưa có đánh giá nào/);
});

test('rating selection exposes accessible choices and announces each sentiment', async () => {
  const container = await ratingFormContext({ authenticated: true });
  const elements = descendants(container);
  const fieldset = elements.find(element => element.className === 'rating-star-fieldset');
  const radios = elements.filter(element => element.type === 'radio');
  const feedback = elements.find(element => element.className === 'rating-write-feedback');
  const submit = elements.find(element => element.textContent === 'Lưu đánh giá');
  const sentiments = ['Rất không hài lòng', 'Chưa hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng'];

  assert.equal(fieldset.tagName, 'fieldset');
  assert.equal(fieldset.children[0].tagName, 'legend');
  assert.equal(fieldset.children[0].textContent, 'Chọn số sao đánh giá');
  assert.equal(radios.length, 5);
  assert.equal(feedback.attributes.role, 'status');
  assert.equal(feedback.attributes['aria-live'], 'polite');
  assert.equal(feedback.attributes['aria-atomic'], 'true');
  assert.equal(submit.disabled, true);

  for (let rating = 1; rating <= 5; rating++) {
    const radio = radios.find(input => input.value === String(rating));
    assert.equal(radio.attributes['aria-label'], `${rating} sao, ${sentiments[rating - 1]}`);
    radios.forEach(input => { input.checked = input === radio; });
    radio.handlers.change();
    assert.equal(radio.checked, true);
    assert.equal(feedback.textContent, `${rating} sao · ${sentiments[rating - 1]}`);
    assert.equal(submit.disabled, false);
    assert.equal(elements.filter(element => element.className.includes('rating-write-option') && element.classList.contains('is-selected')).length, rating);
  }
});

test('signed-in demo user can rate and update only a changed star score', async () => {
  const container = await ratingFormContext({ authenticated: true, demo: true });
  let elements = descendants(container);
  const stars = elements.filter(element => element.type === 'radio');
  assert.equal(stars.length, 5);
  assert.match(elements.map(element => element.textContent).join(' '), /0 đánh giá/);
  assert.doesNotMatch(elements.map(element => element.textContent).join(' '), /4\.8|125/);
  const fourStars = stars.find(element => element.value === '4');
  fourStars.handlers.change();
  await container.submitForm();

  elements = descendants(container);
  assert.equal(elements.filter(element => element.type === 'radio').length, 0);
  assert.match(elements.map(element => element.textContent).join(' '), /Đánh giá của bạn/);
  assert.match(elements.map(element => element.textContent).join(' '), /Cập nhật đánh giá/);
  assert.match(elements.map(element => element.textContent).join(' '), /Đánh giá của người dùng khác/);
  assert.doesNotMatch(elements.map(element => element.textContent).join(' '), /Đánh giá chỉ lưu tạm trong phiên demo/);
  assert.equal(elements.some(element => element.textContent === '1 đánh giá'), true);
  assert.equal(container.realSaveCalls(), 0);
  assert.equal(container.sessionStorageValues.size, 1);
  const history = container.getDemoRatingsForUser({ user_id: 'WEB_test', full_name: 'Nguyễn' });
  assert.equal(history.length, 1);
  assert.equal(history[0].product_id, 'HP001');
  assert.equal(history[0].rating, 4);
  assert.equal(history[0].full_name, 'Nguyễn');
  const updateButton = elements.find(element => element.className === 'btn btn-outline-primary rating-update-button');
  assert.equal(updateButton.parentNode.className, 'rating-review-meta');
  assert.equal(updateButton.parentNode.children[0].className, 'rating-review-date');
  assert.match(descendants(container.body).map(element => element.textContent).join(' '), /Đánh giá thành công/);
  const close = descendants(container.body).find(element => element.className === 'rating-success-close');
  close.handlers.click();
  assert.equal(container.body.children.length, 0);

  updateButton.handlers.click();
  let modalElements = descendants(container.body);
  const confirm = modalElements.find(element => element.textContent === 'Xác nhận cập nhật');
  assert.equal(confirm.disabled, true);
  assert.match(modalElements.map(element => element.textContent).join(' '), /Cập nhật đánh giá/);
  const originalRating = modalElements.find(element => element.type === 'radio' && element.value === '4');
  originalRating.handlers.change();
  assert.equal(confirm.disabled, true);
  const changedRating = modalElements.find(element => element.type === 'radio' && element.value === '5');
  changedRating.handlers.change();
  assert.equal(confirm.disabled, false);
  originalRating.handlers.change();
  assert.equal(confirm.disabled, true);
  changedRating.handlers.change();
  assert.equal(confirm.disabled, false);
  const updateForm = modalElements.find(element => element.tagName === 'form');
  await updateForm.handlers.submit({ preventDefault() {} });
  const saved = JSON.parse([...container.sessionStorageValues.values()][0]);
  assert.equal(saved.rating, 5);
  assert.equal(saved.updated_at, saved.timestamp);
  assert.equal(container.getDemoRatingsForUser({ user_id: 'WEB_test' })[0].updated_at, saved.updated_at);
  assert.match(descendants(container.body).map(element => element.textContent).join(' '), /Cập nhật đánh giá thành công/);
  assert.doesNotMatch(descendants(container.body).map(element => element.className).join(' '), /rating-update-overlay/);
});

test('demo deletion can be cancelled and removes only the signed-in user rating with an audit entry', async () => {
  const container = await ratingFormContext({ authenticated: true, demo: true });
  container.saveDemoRating({ user_id: 'WEB_other', full_name: 'Hà' }, 'HP001', 3);
  let elements = descendants(container);
  elements.find(element => element.type === 'radio' && element.value === '4').handlers.change();
  await container.submitForm();
  descendants(container.body).find(element => element.className === 'rating-success-close').handlers.click();

  elements = descendants(container);
  const deleteButton = elements.find(element => element.className === 'btn btn-outline-danger rating-delete-button');
  assert.ok(deleteButton);
  deleteButton.handlers.click();
  let modal = descendants(container.body);
  assert.match(modal.map(element => element.textContent).join(' '), /Xác nhận xóa đánh giá/);
  assert.ok(modal.some(element => element.textContent === 'Xác nhận xóa'));
  modal.find(element => element.textContent === 'Hủy').handlers.click();
  assert.equal(container.body.children.length, 0);
  assert.equal(container.getDemoRatingsForUser({ user_id: 'WEB_test' }).length, 1);

  deleteButton.handlers.click();
  modal = descendants(container.body);
  const form = modal.find(element => element.className === 'rating-delete-form');
  await form.handlers.submit({ preventDefault() {} });

  const auditKey = 'headphone.demo.rating-deletions';
  const audit = JSON.parse(container.sessionStorageValues.get(auditKey));
  assert.equal(audit.length, 1);
  assert.equal(audit[0].action, 'DELETE');
  assert.equal(audit[0].user_id, 'WEB_test');
  assert.equal(audit[0].product_id, 'HP001');
  assert.equal(audit[0].rating, 4);
  assert.equal(container.getDemoRatingsForUser({ user_id: 'WEB_test' }).length, 0);
  assert.equal(container.getDemoRatingsForUser({ user_id: 'WEB_other' }).length, 1);
  elements = descendants(container);
  assert.equal(elements.some(element => element.className === 'rating-own-review'), false);
  assert.equal(elements.some(element => element.textContent === '1 đánh giá'), true);
  assert.equal(elements.some(element => element.textContent === 'Hà'), true);
  assert.match(descendants(container.body).map(element => element.textContent).join(' '), /Xóa đánh giá thành công/);
});

test('demo ratings remain visible as other users when accounts switch', async () => {
  const container = await ratingFormContext({ authenticated: true, demo: true });
  let elements = descendants(container);
  elements.find(element => element.type === 'radio' && element.value === '5').handlers.change();
  await container.submitForm();
  descendants(container.body).find(element => element.className === 'rating-success-close').handlers.click();

  container.setAuthenticatedUser({ user_id: 'WEB_ha', full_name: 'Hà' });
  await container.remountRatingForm();
  elements = descendants(container);
  assert.ok(elements.some(element => element.textContent === 'Nguyễn'));
  assert.ok(elements.some(element => element.textContent === 'Mã người dùng: WEB_test'));
  assert.ok(!elements.some(element => element.className === 'rating-own-review'));
  assert.equal(elements.find(element => element.className === 'rating-filter is-active').textContent, 'Tất cả (1)');
  assert.ok(descendants(elements.find(element => element.className === 'rating-reviews'))
    .some(element => element.textContent === 'Nguyễn'));

  elements.find(element => element.type === 'radio' && element.value === '4').handlers.change();
  await container.submitForm();
  descendants(container.body).find(element => element.className === 'rating-success-close').handlers.click();
  container.setAuthenticatedUser({ user_id: 'WEB_test', full_name: 'Nguyễn' });
  await container.remountRatingForm();
  elements = descendants(container);
  assert.equal(elements.filter(element => element.className === 'rating-own-review').length, 1);
  assert.ok(descendants(elements.find(element => element.className === 'rating-own-review'))
    .some(element => element.textContent === 'Nguyễn'));
  assert.ok(descendants(elements.find(element => element.className === 'rating-reviews'))
    .some(element => element.textContent === 'Hà'));
  assert.equal(elements.find(element => element.className === 'rating-filter is-active').textContent, 'Tất cả (2)');
  assert.equal(container.getDemoRatingsForUser({ user_id: 'WEB_test' }).length, 1);
  assert.equal(container.getDemoRatingsForUser({ user_id: 'WEB_ha' }).length, 1);
});

test('guest in demo mode sees sign-in actions but no selectable stars', async () => {
  const container = await ratingFormContext({ demo: true });
  const elements = descendants(container);
  assert.equal(elements.filter(element => element.type === 'radio').length, 0);
  assert.match(elements.map(element => element.textContent).join(' '), /Đăng nhập để đánh giá/);
  assert.match(elements.map(element => element.textContent).join(' '), /0 đánh giá/);
});

test('filters count all accounts, stay above the own review, and do not hide it', async () => {
  const summary = {
    product_id: 'HP001',
    average_rating: 4.5,
    rating_count: 2,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 },
    current_rating: 5,
    reviews: [
      { user_id: 'WEB_1', full_name: 'Nguyễn An', rating: 5, timestamp: '2026-12-05T13:42:11.000Z', is_current_user: true },
      { user_id: 'WEB_2', full_name: 'Trần Bình', rating: 4, timestamp: '2026-12-04 09:00:00', is_current_user: false },
    ],
  };
  const container = await ratingFormContext({ authenticated: true, summary });
  let elements = descendants(container);
  let text = elements.map(element => element.textContent).join(' ');
  assert.match(text, /Nguyễn An/);
  assert.match(text, /WEB_1/);
  assert.match(text, /05\/12\/2026/);
  assert.match(text, /04\/12\/2026/);
  const filters = elements.find(element => element.className === 'rating-filters');
  const ownSection = elements.find(element => element.className === 'rating-own-review');
  assert.ok(container.children.indexOf(filters) < container.children.indexOf(ownSection));
  assert.equal(filters.children[0].textContent, 'Tất cả (2)');
  assert.equal(filters.children.find(element => element.textContent.startsWith('5 sao')).textContent, '5 sao (1)');
  const otherSection = elements.find(element => element.className === 'rating-reviews');
  assert.match(descendants(otherSection).map(element => element.textContent).join(' '), /Đánh giá của người dùng khác/);
  assert.doesNotMatch(descendants(otherSection).map(element => element.textContent).join(' '), /Nguyễn An/);
  const fourStarFilter = elements.find(element => element.className === 'rating-filter' && element.textContent.startsWith('4 sao'));
  fourStarFilter.handlers.click();
  elements = descendants(container);
  assert.ok(elements.some(element => element.textContent === 'Nguyễn An'));
  const filteredOtherSection = elements.find(element => element.className === 'rating-reviews');
  text = descendants(filteredOtherSection).map(element => element.textContent).join(' ');
  assert.match(text, /Trần Bình/);

  const oneStarFilter = elements.find(element => element.className === 'rating-filter' && element.textContent.startsWith('1 sao'));
  oneStarFilter.handlers.click();
  elements = descendants(container);
  assert.ok(elements.some(element => element.textContent === 'Nguyễn An'));
  const noMatchingOtherSection = elements.find(element => element.className === 'rating-reviews');
  text = descendants(noMatchingOtherSection).map(element => element.textContent).join(' ');
  assert.doesNotMatch(text, /Trần Bình/);
  assert.match(text, /Chưa có đánh giá 1 sao/);
});
