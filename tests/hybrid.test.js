import test from 'node:test';
import assert from 'node:assert/strict';
import { combineHybridScores } from '../src/recommendation/hybrid.js';
const item = (id, score, evidence) => ({ product_id: id, score, evidence });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12);

test('weighted Hybrid matches hand calculation and keeps all candidate IDs', () => {
  const cbfScores = [item('B', 0.2), item('A', 0.8)];
  const ubcfScores = [item('A', 0.4), item('B', 1)];
  const out = combineHybridScores({ cbfScores, ubcfScores, alpha: 0.25 });
  assert.deepEqual(out.map(x => x.product_id), ['A', 'B']);
  close(out[0].score, 0.5); close(out[1].score, 0.8);
  assert.equal(out[0].cbf_score, 0.8); assert.equal(out[0].ubcf_score, 0.4);
  assert.equal(out[0].method, 'hybrid');
  assert.equal(out[0].rank, undefined);
});
test('one-sided scores use their full normalized value, including zero', () => {
  const out = combineHybridScores({ cbfScores: [item('A', 0), item('B', 0.7), item('D', null)],
    ubcfScores: [item('B', null), item('C', 0.9), item('D', null)], alpha: 0.1 });
  assert.deepEqual(out.map(x => x.score), [0, 0.7, 0.9, null]);
  assert.deepEqual(out.map(x => x.method), ['cbf', 'cbf', 'ubcf', null]);
  assert.equal(out[0].status, 'scored'); assert.equal(out[3].status, 'missing_score');
});
test('alpha endpoints affect both-scored items; one-sided policy remains explicit', () => {
  const input = { cbfScores: [item('A', 0.2), item('B', 0.8)], ubcfScores: [item('A', 0.9)] };
  assert.equal(combineHybridScores({ ...input, alpha: 0 })[0].score, 0.9);
  assert.equal(combineHybridScores({ ...input, alpha: 1 })[0].score, 0.2);
  assert.equal(combineHybridScores({ ...input, alpha: 0 })[1].score, 0.8);
});
test('Hybrid preserves real evidence without leaking inactive explanations at alpha endpoints', () => {
  const input = { cbfScores: [item('A', 0.2, { matched_features: ['anc'], reason: 'CBF evidence' })],
    ubcfScores: [item('A', 0.9, { neighbor_count: 3, reason: 'UBCF evidence' })] };
  const original = structuredClone(input);
  const mixed = combineHybridScores({ ...input, alpha: 0.5 })[0];
  assert.deepEqual(mixed.evidence, { matched_features: ['anc'], reason: 'CBF evidence', neighbor_count: 3 });
  assert.equal(mixed.component_evidence.ubcf.reason, 'UBCF evidence');
  assert.deepEqual(combineHybridScores({ ...input, alpha: 0 })[0].evidence, { neighbor_count: 3 });
  assert.equal(combineHybridScores({ ...input, alpha: 1 })[0].evidence.neighbor_count, undefined);
  assert.deepEqual(input, original);
});
test('empty inputs do not fabricate points or products, and lists are not cut to Top-5', () => {
  assert.deepEqual(combineHybridScores({ cbfScores: [], ubcfScores: [], alpha: 0.5 }), []);
  const cbfScores = Array.from({ length: 12 }, (_, i) => item(`P${i}`, i / 12));
  assert.equal(combineHybridScores({ cbfScores, ubcfScores: [], alpha: 0.5 }).length, 12);
});
test('invalid alpha, raw stars, duplicate products and malformed lists are rejected', () => {
  const base = { cbfScores: [], ubcfScores: [], alpha: 0.5 };
  for (const alpha of [undefined, NaN, Infinity, '0.5', -0.1, 1.1]) {
    assert.throws(() => combineHybridScores({ ...base, alpha }));
  }
  for (const cbfScores of [null, {}, [item('A', 4)], [item('A', -1)], [item('A', NaN)],
    [item('A', undefined)], [item('A', 0), item('A', 1)], [item('', 1)]]) {
    assert.throws(() => combineHybridScores({ ...base, cbfScores }));
  }
});
