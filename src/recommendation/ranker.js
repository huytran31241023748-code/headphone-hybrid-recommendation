import { NotImplementedError } from '../utils/errors.js';

// TODO: Filter rated products and duplicates, apply deterministic ties, return at most limit.
export function rankRecommendations({ scores, excludedProductIds, limit = 5 }) {
  throw new NotImplementedError('ranker');
}
