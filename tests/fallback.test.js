import test from 'node:test';
import assert from 'node:assert/strict';
import { getFallbackRecommendations } from '../src/recommendation/fallback.js';
const products = ['A', 'B', 'C', 'D', 'E'].map(product_id => ({ product_id }));
const r = (user_id, product_id, rating) => ({ user_id, product_id, rating });
const ratings = [r('U1', 'A', 5), r('U1', 'B', 5), r('U2', 'B', 5), r('U1', 'C', 4), r('U1', 'D', 5)];

test('fallback sorts by observed average, then count, then stable product ID', () => {
  const out = getFallbackRecommendations({ products, ratings });
  assert.deepEqual(out.items.map(x => x.product_id), ['B', 'A', 'D', 'C']);
  assert.deepEqual(out.items.map(x => x.rank), [1, 2, 3, 4]);
  assert.deepEqual(out.items[0].evidence, { average_rating: 5, rating_count: 2 });
  assert.equal(out.status, 'fallback'); assert.equal(out.fallback_used, true);
  assert.ok(out.items.every(x => x.reason === 'Gợi ý chung khi chưa đủ dữ liệu cá nhân hóa'));
});
test('already-rated products and unrated products are never inserted to fill a list', () => {
  const out = getFallbackRecommendations({ products, ratings, excludeIds: ['B', 'A', 'D'] });
  assert.deepEqual(out.items.map(x => x.product_id), ['C']);
  assert.equal(out.items[0].method, 'fallback');
});
test('no allowed history yields an explicit empty state rather than synthetic popularity', () => {
  const out = getFallbackRecommendations({ products, ratings: [] });
  assert.equal(out.status, 'insufficient_history'); assert.equal(out.fallback_used, false);
  assert.deepEqual(out.items, []);
  assert.deepEqual(getFallbackRecommendations({ products: [], ratings: [] }).items, []);
  assert.equal(getFallbackRecommendations({ products, ratings, excludeIds: products.map(p => p.product_id) }).fallback_used, false);
});
test('fallback uses only the supplied history and never mutates it', () => {
  const allowed = [r('TRAIN', 'C', 2)], original = structuredClone(allowed);
  assert.deepEqual(getFallbackRecommendations({ products, ratings: allowed }).items.map(x => x.product_id), ['C']);
  assert.deepEqual(allowed, original);
  assert.equal(getFallbackRecommendations({ products, ratings, limit: 2 }).items.length, 2);
  assert.equal(getFallbackRecommendations({ products, ratings, limit: 0 }).items.length, 0);
});
test('bad histories, unknown products and duplicate ratings fail loudly', () => {
  for (const bad of [[r('U', 'X', 5)], [r('U', 'A', 0)], [r('U', 'A', '5')],
    [r('U', 'A', 2.5)], [r('', 'A', 5)], [ratings[0], ratings[0]]]) {
    assert.throws(() => getFallbackRecommendations({ products, ratings: bad }));
  }
  assert.throws(() => getFallbackRecommendations({ products: [...products, products[0]], ratings }));
  assert.throws(() => getFallbackRecommendations({ products, ratings, excludeIds: [null] }));
  assert.throws(() => getFallbackRecommendations({ products, ratings, limit: -1 }));
  assert.throws(() => getFallbackRecommendations());
});
