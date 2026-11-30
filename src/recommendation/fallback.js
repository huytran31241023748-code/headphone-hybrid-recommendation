import { NotImplementedError } from '../utils/errors.js';

// TODO: Use only allowed historical data, report fallback status and exclude rated products.
export function getFallbackRecommendations({ products, ratings, excludeIds, limit }) {
  throw new NotImplementedError('fallback');
}
