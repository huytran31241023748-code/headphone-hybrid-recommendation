import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreContentBased } from '../src/recommendation/cbf.js';
import { scoreCollaborative } from '../src/recommendation/ubcf.js';
import { combineHybridScores } from '../src/recommendation/hybrid.js';
import { calculateMetrics } from '../experiments/metrics.js';
import { NotImplementedError } from '../src/utils/errors.js';
import { validateRating } from '../src/validators/rating.validator.js';
import { readConfig } from '../src/config/env.js';

test('unimplemented algorithms and metrics do not fabricate research results', () => {
  for (const fn of [scoreContentBased, scoreCollaborative, combineHybridScores, calculateMetrics]) {
    assert.throws(() => fn({}), NotImplementedError);
  }
});
test('rating validator rejects strings, decimals, zero and missing values', () => {
  for (const rating of ['5', 2.5, 0, 6, null, undefined]) assert.throws(() => validateRating({ rating }));
  for (const rating of [1, 2, 3, 4, 5]) assert.doesNotThrow(() => validateRating({ rating }));
});
test('configuration rejects bad ports and databases within public', () => {
  assert.throws(() => readConfig({ PORT: 'abc' }));
  assert.throws(() => readConfig({ PORT: '0' }));
  assert.throws(() => readConfig({ DB_PATH: 'public/database.sqlite' }));
});
