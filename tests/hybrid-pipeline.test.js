import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHybridRecommendations } from '../src/recommendation/hybrid-pipeline.js';
import { scoreContentBased } from '../src/recommendation/cbf.js';
const products = Array.from({ length: 9 }, (_, i) => ({ product_id: `HP${i + 1}`,
  wear_type: i % 2 ? 'Over-ear' : 'In-ear', connection: 'Bluetooth', anc: i % 2, price_vnd: 100 + i * 10 }));
const r = (u, id, rating) => ({ user_id: u, product_id: id, rating });
const s = (id, score, evidence) => ({ product_id: id, score, evidence });
const base = { userId: 'U1', products, ratings: [r('U1', 'HP1', 5)], cbfScores: [], ubcfScores: [] };

test('assembly excludes rated products BEFORE per-method normalization and ranks the full candidate union', () => {
  const out = buildHybridRecommendations({ ...base,
    cbfScores: [s('HP1', -100), s('HP2', 2), s('HP3', 4)],
    ubcfScores: [s('HP2', 5), s('HP3', 1)], alpha: 0.75 });
  assert.equal(out.status, 'personalized'); assert.equal(out.fallback_used, false);
  assert.deepEqual(out.items.map(x => [x.product_id, x.score]), [['HP3', 0.75], ['HP2', 0.25]]);
  assert.equal(out.items[0].cbf_score, 1); assert.equal(out.items[1].cbf_score, 0);
});
test('available CBF zero scores remain personalized, ties use existing ranker ordering', () => {
  const out = buildHybridRecommendations({ ...base, cbfScores: [s('HP3', 7), s('HP2', 7)] });
  assert.equal(out.status, 'personalized'); assert.equal(out.fallback_used, false);
  assert.deepEqual(out.items.map(x => [x.product_id, x.score]), [['HP2', 0], ['HP3', 0]]);
});
test('assembly works with Kim Anh actual CBF and missing UBCF scores without pretending UBCF ran', () => {
  const cbf = scoreContentBased({ userId: 'U1', products, ratings: base.ratings });
  const out = buildHybridRecommendations({ ...base, cbfScores: cbf.scores, ubcfScores: [] });
  assert.equal(out.items.length, 5);
  assert.ok(out.items.every(x => x.method === 'cbf' && x.ubcf_score === null && typeof x.reason === 'string'));
  assert.equal(new Set(out.items.map(x => x.product_id)).size, 5);
});
test('only zero personalized results activate general fallback, partial results stay partial', () => {
  const input = { ...base, ratings: [...base.ratings, r('U2', 'HP2', 5), r('U2', 'HP3', 4)] };
  const out = buildHybridRecommendations(input);
  assert.equal(out.status, 'fallback'); assert.equal(out.fallback_used, true);
  assert.deepEqual(out.items.map(x => x.product_id), ['HP2', 'HP3']);
  const partial = buildHybridRecommendations({ ...input, cbfScores: [s('HP4', 0.8)] });
  assert.equal(partial.status, 'personalized'); assert.equal(partial.items.length, 1);
  assert.equal(partial.items[0].product_id, 'HP4'); assert.equal(partial.fallback_used, false);
});
test('research can disable fallback explicitly; absent data never becomes fabricated results', () => {
  const input = { ...base, ratings: [...base.ratings, r('U2', 'HP2', 5)] };
  assert.deepEqual(buildHybridRecommendations({ ...input, allowFallback: false }).items, []);
  const out = buildHybridRecommendations({ ...base, ratings: [] });
  assert.equal(out.status, 'insufficient_history'); assert.equal(out.fallback_used, false);
  assert.deepEqual(out.items, []);
});
test('two accounts exclude their own history, not each other history', () => {
  const ratings = [r('U1', 'HP1', 1), r('U2', 'HP2', 5)];
  const cbfScores = [s('HP1', 1), s('HP2', 0.4), s('HP3', 0.7)];
  const first = buildHybridRecommendations({ ...base, ratings, cbfScores });
  const second = buildHybridRecommendations({ ...base, userId: 'U2', ratings, cbfScores });
  assert.ok(!first.items.some(x => x.product_id === 'HP1'));
  assert.ok(first.items.some(x => x.product_id === 'HP2'));
  assert.ok(!second.items.some(x => x.product_id === 'HP2'));
  assert.ok(second.items.some(x => x.product_id === 'HP1'));
});
test('inactive CBF evidence is not used to explain alpha=0 results', () => {
  const out = buildHybridRecommendations({ ...base, alpha: 0,
    cbfScores: [s('HP2', 0.3, { matched_features: ['anc'] })],
    ubcfScores: [s('HP2', 4, { neighbor_count: 2 })] });
  assert.equal(out.items[0].reason, 'Gợi ý dựa trên đánh giá của những người dùng có mức độ tương đồng với bạn');
});
test('malformed data is not hidden by fallback, and input arrays stay unchanged', () => {
  const original = structuredClone(base);
  buildHybridRecommendations(base); assert.deepEqual(base, original);
  for (const override of [{ alpha: 2 }, { limit: 6 }, { allowFallback: 'false' }, { userId: '' },
    { cbfScores: undefined }, { ubcfScores: null }, { cbfScores: [s('UNKNOWN', 1)] },
    { cbfScores: [s('HP1', undefined)] }, { cbfScores: [s('HP2', 1), s('HP2', 2)] },
    { ratings: [r('U1', 'HP1', 6)] }, { products: [...products, products[0]] }]) {
    assert.throws(() => buildHybridRecommendations({ ...base, ...override }));
  }
});

test('empty or fully rated catalogs report no_candidates without claiming the user lacks history', () => {
  for (const input of [{ ...base, products: [], ratings: [] },
    { ...base, products: products.slice(0, 1) }]) {
    const out = buildHybridRecommendations(input);
    assert.equal(out.status, 'personalized'); assert.equal(out.candidate_status, 'no_candidates');
    assert.equal(out.fallback_used, false); assert.deepEqual(out.items, []);
  }
});
