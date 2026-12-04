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

function node() {
  return { value: '', textContent: '', children: [], handlers: {}, style: {},
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    addEventListener(event, handler) { this.handlers[event] = handler; },
  };
}

async function pageContext(page, options = {}) {
  const nodes = new Map();
  const select = id => { if (!nodes.has(id)) nodes.set(id, node()); return nodes.get(id); };
  const statuses = [];
  let mountedRatings = 0;
  const context = vm.createContext({
    URLSearchParams, location: { search: options.search || '' },
    window: { scrollTo() {} },
    document: { querySelector: select, createElement: node },
    mountHeader() {}, mountRatingForm() { mountedRatings++; },
    showStatus(_container, title, message) { statuses.push({ title, message }); },
    productCard(product, opts) { return { ...node(), product, opts }; },
    formatPrice: String, productImage: value => value || '/placeholder.svg',
    fetchProducts: options.fetchProducts || (async () => options.products || []),
    fetchProduct: options.fetchProduct || (async () => options.product),
  });
  const source = readFileSync(new URL(`../public/js/pages/${page}.js`, import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '');
  vm.runInContext(source, context);
  await setImmediate();
  return { select, statuses, get mountedRatings() { return mountedRatings; } };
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

test('demo product details never mount a form that could write ratings', async () => {
  const ui = await pageContext('product-detail', { search: '?id=HP001&demo=1', product: { product_id: 'HP001', name: 'Demo', data_origin: 'simulated' } });
  assert.equal(ui.mountedRatings, 0);
  assert.match(ui.statuses.at(-1).message, /không lưu đánh giá/);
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
