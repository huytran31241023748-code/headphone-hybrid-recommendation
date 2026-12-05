import { recommendationConfig } from '../config/recommendation.js';
import { normalizeScores } from './score-normalizer.js';
import { combineHybridScores } from './hybrid.js';
import { getFallbackRecommendations } from './fallback.js';
import { rankRecommendations } from './ranker.js';
import { buildReason } from './reason-builder.js';

// Pure assembly boundary for Huy/Cuong/Quang. The caller must pass complete raw
// scores and ONLY history allowed in that run (Train for offline evaluation).
// This does not call the unfinished UBCF or pretend the website API is complete.
export function buildHybridRecommendations({ userId, products, ratings, cbfScores, ubcfScores,
  alpha = recommendationConfig.alpha, limit = recommendationConfig.topN, allowFallback = true } = {}) {
  if (typeof userId !== 'string' || !userId.trim()) throw new TypeError('userId is required');
  if (!Array.isArray(products) || !Array.isArray(ratings)) throw new TypeError('products and ratings must be arrays');
  if (!Number.isInteger(limit) || limit < 1 || limit > 5) throw new RangeError('limit must be from 1 to 5');
  if (typeof allowFallback !== 'boolean') throw new TypeError('allowFallback must be boolean');
  const catalog = new Map();
  for (const product of products) {
    if (!product || typeof product.product_id !== 'string' || !product.product_id.trim()) {
      throw new TypeError('Each product needs a non-empty product_id');
    }
    if (catalog.has(product.product_id)) throw new TypeError('Duplicate product');
    catalog.set(product.product_id, product);
  }
  const ratedIds = new Set(), seen = new Set();
  for (const row of ratings) {
    if (!row || typeof row.user_id !== 'string' || !row.user_id.trim() || !catalog.has(row.product_id)
      || !Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5) throw new TypeError('Invalid historical rating');
    const key = JSON.stringify([row.user_id, row.product_id]);
    if (seen.has(key)) throw new TypeError('Duplicate user-product rating');
    seen.add(key);
    if (row.user_id === userId) ratedIds.add(row.product_id);
  }
  const noCandidates = catalog.size === ratedIds.size;
  const eligible = scores => {
    if (!Array.isArray(scores)) throw new TypeError('Component scores must be arrays, use [] for no scores');
    // Validate all rows, including ones that will be excluded; never silently
    // reinterpret invalid component data as insufficient history.
    const unique = new Set();
    for (const item of scores) {
      if (!item || !catalog.has(item.product_id)) throw new TypeError('Score for unknown product');
      if (unique.has(item.product_id)) throw new TypeError('Duplicate component score');
      unique.add(item.product_id);
      if (item.score !== null && !Number.isFinite(item.score)) throw new TypeError('Invalid component score');
    }
    return normalizeScores(scores.filter(item => !ratedIds.has(item.product_id)));
  };
  const combined = combineHybridScores({ cbfScores: eligible(cbfScores), ubcfScores: eligible(ubcfScores), alpha });
  const ranked = rankRecommendations({ scores: combined, excludedProductIds: [...ratedIds], limit });
  if (ranked.length || noCandidates) {
    const items = ranked.map(item => ({ ...item,
      reason: buildReason({ product: catalog.get(item.product_id), evidence: item.evidence, method: item.method }) }));
    return { user_id: userId, method: 'hybrid', status: 'personalized', fallback_used: false,
      ...(noCandidates ? { candidate_status: 'no_candidates' } : {}), items };
  }
  if (allowFallback) {
    return { ...getFallbackRecommendations({ products, ratings, excludeIds: [...ratedIds], limit }),
      user_id: userId, method: 'hybrid' };
  }
  return { user_id: userId, method: 'hybrid', status: 'insufficient_history', fallback_used: false, items: [] };
}
