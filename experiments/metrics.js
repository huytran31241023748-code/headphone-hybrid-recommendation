import { NotImplementedError } from '../src/utils/errors.js';

// TODO: document denominators for fewer than five results and no relevant test items.
export function calculateMetrics({ recommendations, relevantProductIds, topN = 5 }) {
  throw new NotImplementedError('Precision@5 và Recall@5');
}
