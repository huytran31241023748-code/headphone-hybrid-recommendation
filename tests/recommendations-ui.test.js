import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fetchRecommendations } from '../public/js/core/recommendations-api.js';

test('recommendations use the real API by default and preserve 401', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, '/api/recommendations');
    return { ok: false, status: 401, async json() { return { success: false, error: { code: 'AUTH_REQUIRED', message: 'Vui lòng đăng nhập.' } }; } };
  });
  await assert.rejects(fetchRecommendations(), error => error.status === 401);
});

test('a sample scenario alone cannot bypass the real API', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(fetchRecommendations({ sampleScenario: 'co-goi-y' }), /Failed to fetch/);
});

test('malformed API data is an error rather than insufficient history', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, async json() { return { success: true, data: { status: 'unexpected', items: [] } }; } }));
  await assert.rejects(fetchRecommendations(), /không hợp lệ/);
});

test('the real API result keeps its order, reasons and empty result status', async t => {
  const data = { status: 'personalized', items: [{ product_id: 'HP002', reason: 'Reason 2' }, { product_id: 'HP001', reason: 'Reason 1' }] };
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, async json() { return { success: true, data }; } }));
  assert.deepEqual(await fetchRecommendations(), data);
});

test('explicit demo mode avoids the API and labels simulated product data', async t => {
  t.mock.method(globalThis, 'fetch', async () => { assert.fail('Demo must not call the real API'); });
  const data = await fetchRecommendations({ demo: true, sampleScenario: 'co-goi-y' });
  assert.equal(data.items.length, 5);
  assert.ok(data.items.every(item => item.data_origin === 'simulated'));
  const fewer = await fetchRecommendations({ demo: true, sampleScenario: 'it-ket-qua' });
  assert.equal(fewer.items.length, 2);
});

function node() {
  return { textContent: '', children: [], handlers: {},
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    setAttribute() {}, addEventListener(event, handler) { this.handlers[event] = handler; },
    querySelector() { return this; },
  };
}

function renderer() {
  const statuses = [];
  const cards = [];
  const context = vm.createContext({
    document: { createElement: node },
    productCard(item, options) { cards.push({ item, options }); return node(); },
    showStatus(_container, title, message) { statuses.push({ title, message }); },
  });
  const source = readFileSync(new URL('../public/js/components/recommendation-list.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
  vm.runInContext(source, context);
  return { context, cards, statuses, container: node() };
}

test('an empty personalized result is not presented as insufficient history', () => {
  const ui = renderer();
  ui.context.renderRecommendations(ui.container, { status: 'personalized', items: [] });
  assert.equal(ui.statuses.at(-1).title, 'Chưa có sản phẩm gợi ý');
});

test('insufficient history follows only the explicit backend status', () => {
  const ui = renderer();
  ui.context.renderRecommendations(ui.container, { status: 'insufficient_history', items: [] });
  assert.match(ui.statuses.at(-1).title, /chưa có đủ đánh giá/);
});

test('rendering keeps backend order, caps at five and passes demo mode to shared cards', () => {
  const ui = renderer();
  const items = [6, 5, 4, 3, 2, 1].map(i => ({ product_id: `HP00${i}`, reason: `Reason ${i}` }));
  ui.context.renderRecommendations(ui.container, { status: 'personalized', items }, { demo: true });
  assert.deepEqual(ui.cards.map(card => card.item.product_id), items.slice(0, 5).map(item => item.product_id));
  assert.ok(ui.cards.every(card => card.options.demo === true && card.options.reason === card.item.reason));
});

test('fallback is visibly identified as general recommendations', () => {
  const ui = renderer();
  ui.context.renderRecommendations(ui.container, { status: 'fallback', items: [{ product_id: 'HP001' }] });
  assert.match(ui.container.children[0].textContent, /chưa phải gợi ý riêng/);
});
