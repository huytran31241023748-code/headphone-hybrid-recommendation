import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeScores } from '../src/recommendation/score-normalizer.js';
const rows = values => values.map((score, i) => ({ product_id: `HP${i}`, score }));
const values = result => result.map(row => row.score);

test('Min-Max matches hand calculation and preserves raw values, evidence and input', () => {
  const input = rows([-3, 1, 5, null]);
  input[1].evidence = { neighbor_count: 2 };
  const original = structuredClone(input), out = normalizeScores(input);
  assert.deepEqual(values(out), [0, 0.5, 1, null]);
  assert.deepEqual(out.map(x => x.raw_score), [-3, 1, 5, null]);
  assert.deepEqual(out[1].evidence, input[1].evidence);
  assert.deepEqual(input, original);
  assert.equal(out[0].status, 'scored');
  assert.equal(out[3].status, 'missing_score');
});
test('equal scores and a single score become zero, missing scores stay null', () => {
  assert.deepEqual(values(normalizeScores(rows([4, null, 4]))), [0, null, 0]);
  assert.deepEqual(values(normalizeScores(rows([8]))), [0]);
  assert.deepEqual(values(normalizeScores(rows([null, null]))), [null, null]);
  assert.deepEqual(normalizeScores([]), []);
});
test('normalization is per supplied method and batch, without rounding', () => {
  assert.deepEqual(values(normalizeScores(rows([1, 2, 4]))), [0, 1 / 3, 1]);
  assert.deepEqual(values(normalizeScores(rows([2, 4]))), [0, 1]);
});
test('extreme opposite finite scores cannot overflow the normalization range', () => {
  assert.deepEqual(values(normalizeScores(rows([-Number.MAX_VALUE, 0, Number.MAX_VALUE]))), [0, 0.5, 1]);
});
test('corrupt, missing, duplicate and nonnumeric scores fail instead of becoming zero', () => {
  for (const score of [undefined, NaN, Infinity, -Infinity, '4', false]) {
    assert.throws(() => normalizeScores(rows([score])), TypeError);
  }
  for (const input of [null, {}, [null], [{ product_id: '', score: 1 }],
    [{ product_id: 'A', score: 1 }, { product_id: 'A', score: 2 }]]) {
    assert.throws(() => normalizeScores(input), TypeError);
  }
});
