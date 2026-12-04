import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeProducts } from '../src/recommendation/feature-encoder.js';
import { scoreContentBased, cosineSimilarity } from '../src/recommendation/cbf.js';

const products = [
  { product_id: 'HP001', wear_type: 'In-ear', connection: 'Bluetooth', anc: 0, price_vnd: 100 },
  { product_id: 'HP002', wear_type: 'Over-ear', connection: 'Wired', anc: 1, price_vnd: 300 },
  { product_id: 'HP003', wear_type: 'In-ear', connection: 'Bluetooth', anc: 0, price_vnd: 100 },
  { product_id: 'HP004', wear_type: 'On-ear', connection: 'Both', anc: 1, price_vnd: 200 },
];
const ratings = [
  { user_id: 'U001', product_id: 'HP001', rating: 5 },
  { user_id: 'U001', product_id: 'HP002', rating: 4 },
];
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);

test('encoder uses the specified seven dimensions and handles Both', () => {
  const encoded = encodeProducts(products);
  assert.deepEqual(encoded.products[0]._cbfVector, [1, 0, 0, 1, 0, 0, 0]);
  assert.deepEqual(encoded.products[3]._cbfVector, [0, 1, 0, 1, 1, 1, 0.5]);
  assert.equal(encoded.featureNames.length, 7);
});

test('equal prices normalize to zero without invalid scores', () => {
  const encoded = encodeProducts(products.map(p => ({ ...p, price_vnd: 100 })));
  assert.ok(encoded.products.every(p => p._cbfVector[6] === 0));
});

test('the profile and cosine match an independently calculated weighted example', () => {
  const result = scoreContentBased({ userId: 'U001', products, ratings });
  const expected = [5 / 9, 0, 4 / 9, 5 / 9, 4 / 9, 4 / 9, 4 / 9];
  result.profile.forEach((value, i) => close(value, expected[i]));
  close(result.scores.find(p => p.product_id === 'HP003').score, 10 / Math.sqrt(228));
});

test('CBF returns every eligible candidate even when config contains topN=5', () => {
  const catalog = Array.from({ length: 12 }, (_, i) => ({ ...products[0], product_id: `HP${String(i + 1).padStart(3, '0')}` }));
  const result = scoreContentBased({ userId: 'U001', products: catalog, ratings: [ratings[0]], config: { topN: 5 } });
  assert.equal(result.scores.length, 11);
  assert.ok(result.scores.every(p => p.product_id !== 'HP001'));
});

test('new users and users without positive history return distinct statuses without fabricated scores', () => {
  const newUser = scoreContentBased({ userId: 'U999', products, ratings });
  assert.equal(newUser.status, 'new_user');
  assert.deepEqual(newUser.scores, []);
  const low = scoreContentBased({ userId: 'U001', products, ratings: [{ ...ratings[0], rating: 3 }] });
  assert.equal(low.status, 'no_positive_history');
  assert.equal(low.profile, null);
  assert.deepEqual(low.scores, []);
});

test('all actual ratings, including low ratings, exclude products from candidates', () => {
  const result = scoreContentBased({ userId: 'U001', products, ratings: [ratings[0], { ...ratings[1], rating: 1 }] });
  assert.deepEqual(result.scores.map(p => p.product_id), ['HP003', 'HP004']);
  assert.deepEqual(result.profile, [1, 0, 0, 1, 0, 0, 0]);
});

test('unrelated users cannot influence the CBF profile or scores', () => {
  const first = scoreContentBased({ userId: 'U001', products, ratings });
  const second = scoreContentBased({ userId: 'U001', products, ratings: [...ratings, { user_id: 'U002', product_id: 'HP004', rating: 5 }] });
  assert.deepEqual(second, first);
});

test('output follows the shared score/evidence contract without ranking or rounding early', () => {
  const result = scoreContentBased({ userId: 'U001', products, ratings });
  assert.equal(result.method, 'cbf');
  assert.equal(result.status, 'ok');
  assert.equal(result.user_id, 'U001');
  for (const item of result.scores) {
    assert.equal(item.status, 'scored');
    assert.ok(Number.isFinite(item.score) && item.score >= 0 && item.score <= 1);
    assert.ok(Array.isArray(item.evidence.matched_features));
    assert.equal(typeof item.evidence.reason, 'string');
    assert.equal(item.rank, undefined);
  }
});

test('Both is not explained as a full connection match from Bluetooth-only history', () => {
  const result = scoreContentBased({ userId: 'U001', products, ratings: [ratings[0]] });
  const both = result.scores.find(p => p.product_id === 'HP004');
  assert.ok(!both.evidence.matched_features.includes('connection'));
});

test('duplicate products, unknown references and invalid ratings are rejected', () => {
  assert.throws(() => encodeProducts([...products, products[0]]), /Duplicate/);
  assert.throws(() => scoreContentBased({ userId: 'U001', products, ratings: [...ratings, ratings[0]] }), /Duplicate/);
  assert.throws(() => scoreContentBased({ userId: 'U001', products, ratings: [{ ...ratings[0], product_id: 'HP999' }] }), /Unknown/);
  for (const rating of [0, 6, 2.5, null]) {
    assert.throws(() => scoreContentBased({ userId: 'U001', products, ratings: [{ ...ratings[0], rating }] }));
  }
});

test('missing encoder fields cannot silently become a valid feature vector', () => {
  assert.throws(() => encodeProducts([{ ...products[0], anc: null }]));
  assert.throws(() => encodeProducts([{ ...products[0], wear_type: 'Earbuds' }]));
  assert.throws(() => encodeProducts([{ ...products[0], connection: 'Có dây' }]));
  assert.throws(() => scoreContentBased());
});

test('empty catalogs and exhausted candidates return no_candidates', () => {
  assert.equal(scoreContentBased({ userId: 'U001', products: [], ratings: [] }).status, 'no_candidates');
  const result = scoreContentBased({ userId: 'U001', products: products.slice(0, 2), ratings });
  assert.equal(result.status, 'no_candidates');
  assert.deepEqual(result.scores, []);
});

test('cosine handles a zero norm as a missing score rather than zero similarity', () => {
  assert.equal(cosineSimilarity([0, 0], [1, 1]), null);
  assert.throws(() => cosineSimilarity([1], [1, 2]));
});

test('CBF leaves caller data untouched', () => {
  const before = JSON.stringify({ products, ratings });
  scoreContentBased({ userId: 'U001', products, ratings });
  assert.equal(JSON.stringify({ products, ratings }), before);
});

test('the original 150-record contribution can be encoded and scored as a fixture', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/cbf-products.json', import.meta.url), 'utf8'));
  assert.equal(fixture.length, 150);
  const result = scoreContentBased({ userId: 'U001', products: fixture, ratings: [ratings[0]] });
  assert.equal(result.scores.length, 149);
});
