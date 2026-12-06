import { buildReason } from './reason-builder.js';

// General recommendations based only on the caller's allowed historical ratings.
// No fabricated popularity for unrated products; no automatic data loading.
export function getFallbackRecommendations({ products, ratings, excludeIds = [], limit = 5 } = {}) {
  if (!Array.isArray(products) || !Array.isArray(ratings) || !Array.isArray(excludeIds)) {
    throw new TypeError('products, ratings and excludeIds must be arrays');
  }
  if (!Number.isInteger(limit) || limit < 0) throw new RangeError('limit must be a non-negative integer');
  const catalog = new Map();
  for (const product of products) {
    if (!product || typeof product.product_id !== 'string' || !product.product_id.trim()) {
      throw new TypeError('Each product needs a non-empty product_id');
    }
    if (catalog.has(product.product_id)) throw new TypeError(`Duplicate product: ${product.product_id}`);
    catalog.set(product.product_id, product);
  }
  if (excludeIds.some(id => typeof id !== 'string' || !id.trim())) throw new TypeError('Invalid excluded product ID');
  const excluded = new Set(excludeIds), seen = new Set(), stats = new Map();
  for (const row of ratings) {
    if (!row || typeof row.user_id !== 'string' || !row.user_id.trim() || !catalog.has(row.product_id)
      || !Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5) {
      throw new TypeError('Invalid historical rating or unknown product');
    }
    const key = JSON.stringify([row.user_id, row.product_id]);
    if (seen.has(key)) throw new TypeError('Duplicate user-product rating');
    seen.add(key);
    const stat = stats.get(row.product_id) ?? { sum: 0, count: 0 };
    stat.sum += row.rating; stat.count += 1; stats.set(row.product_id, stat);
  }
  const candidates = [...stats].filter(([id]) => !excluded.has(id)).map(([product_id, stat]) => ({
    product_id, score: stat.sum / stat.count, method: 'fallback', status: 'scored',
    fallback_used: true, evidence: { average_rating: stat.sum / stat.count, rating_count: stat.count },
    reason: buildReason({ method: 'fallback' }),
  }));
  candidates.sort((a, b) => b.score - a.score || b.evidence.rating_count - a.evidence.rating_count
    || (a.product_id < b.product_id ? -1 : a.product_id > b.product_id ? 1 : 0));
  const items = candidates.slice(0, limit).map((item, i) => ({ ...item, rank: i + 1 }));
  return { method: 'fallback', status: items.length ? 'fallback' : 'insufficient_history',
    fallback_used: items.length > 0, items };
}
