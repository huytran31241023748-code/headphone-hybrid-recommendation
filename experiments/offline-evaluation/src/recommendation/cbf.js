import { encodeProducts } from './feature-encoder.js';

const POSITIVE_RATING_MIN = 4;

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
    throw new Error("Cosine vectors must have the same length");
  }
  const dot = a.reduce((sum, x, i) => sum + x * b[i], 0);
  const normA = Math.sqrt(a.reduce((sum, x) => sum + x * x, 0));
  const normB = Math.sqrt(b.reduce((sum, x) => sum + x * x, 0));
  if (normA === 0 || normB === 0) return null;
  return Math.max(-1, Math.min(1, dot / (normA * normB)));
}

function validateRatings(ratings, productIds) {
  if (!Array.isArray(ratings)) throw new Error("ratings must be an array");
  const seen = new Set();
  return ratings.map((r) => {
    if (!r || typeof r !== "object") throw new Error("Each rating must be an object");
    const userId = String(r.user_id || "").trim();
    const productId = String(r.product_id || "").trim();
    const rating = Number(r.rating);
    if (!userId || !productId) throw new Error("user_id and product_id are required");
    if (!productIds.has(productId)) throw new Error(`Unknown product_id in ratings: ${productId}`);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error(`rating must be an integer from 1 to 5 (${userId}, ${productId})`);
    }
    const key = `${userId}::${productId}`;
    if (seen.has(key)) throw new Error(`Duplicate user-product rating: ${key}`);
    seen.add(key);
    return { user_id: userId, product_id: productId, rating };
  });
}

function buildUserProfile(userId, ratings, productById) {
  const positive = ratings.filter(r =>
    r.user_id === userId && r.rating >= POSITIVE_RATING_MIN
  );
  if (positive.length === 0) return null;

  const totalWeight = positive.reduce((s, r) => s + r.rating, 0);
  const profile = Array(7).fill(0);
  for (const r of positive) {
    const vector = productById.get(r.product_id)._cbfVector;
    for (let i = 0; i < 7; i++) profile[i] += r.rating * vector[i];
  }
  return profile.map(v => v / totalWeight);
}

function explainMatch(profile, product) {
  const matches = [];
  const featureLabels = [
    ["In-ear", "On-ear", "Over-ear"],
    ["Bluetooth", "Wired"],
    ["ANC"]
  ];
  const groups = [
    { start: 0, end: 3, title: "Kiểu đeo" },
    { start: 3, end: 5, title: "Kết nối" },
    { start: 5, end: 6, title: "ANC" }
  ];
  for (const g of groups) {
    let best = -1, bestVal = 0;
    for (let i = g.start; i < g.end; i++) {
      const contribution = profile[i] * product._cbfVector[i];
      if (contribution > bestVal) { bestVal = contribution; best = i; }
    }
    if (best >= 0) {
      const localIndex = best - g.start;
      matches.push(g.title === "ANC" ? "Chống ồn chủ động (ANC)" : `${g.title}: ${featureLabels[groups.indexOf(g)][localIndex]}`);
    }
  }
  // Price is continuous and is part of cosine; do not invent a natural-language
  // price preference label from a single normalized coordinate.
  return matches.length
    ? `Phù hợp với hồ sơ sở thích ở ${matches.join("; ")}.`
    : "Có mức tương đồng với hồ sơ sở thích theo vector đặc trưng của hệ thống.";
}


// Raw scores for every eligible candidate; Hybrid normalizes and ranks later.
export function scoreContentBased({ userId, products, ratings, config } = {}) {
  if (typeof userId !== 'string' || !userId.trim()) throw new Error('userId is required');
  userId = userId.trim();
  const catalog = encodeProducts(products);
  const productById = new Map(catalog.products.map(p => [p.product_id, p]));
  const cleanRatings = validateRatings(ratings, new Set(productById.keys()));
  const userRatings = cleanRatings.filter(r => r.user_id === userId);
  const profile = buildUserProfile(userId, cleanRatings, productById);
  const base = { user_id: userId, method: 'cbf', feature_names: catalog.featureNames,
    price_min_vnd: catalog.minPrice, price_max_vnd: catalog.maxPrice };
  if (!catalog.products.length) return { ...base, status: 'no_candidates', profile: null, scores: [] };
  if (!profile) return { ...base, status: userRatings.length ? 'no_positive_history' : 'new_user', profile: null, scores: [] };
  const ratedIds = new Set(userRatings.map(r => r.product_id));
  const scores = catalog.products.filter(p => !ratedIds.has(p.product_id)).map(product => {
    const score = cosineSimilarity(profile, product._cbfVector);
    const hasMatch = (start, end) => profile.slice(start, end).some((value, i) => value * product._cbfVector[start + i] > 0);
    const matched_features = [];
    if (hasMatch(0, 3)) matched_features.push('wear_type');
    // Both is explained as a full connection match only if both dimensions overlap.
    const connectionMatches = [3, 4].filter(i => product._cbfVector[i] > 0).every(i => profile[i] > 0);
    if (connectionMatches) matched_features.push('connection');
    if (hasMatch(5, 6)) matched_features.push('anc');
    return { product_id: product.product_id, score, status: score === null ? 'missing_score' : 'scored',
      evidence: { matched_features, reason: explainMatch(profile, product) } };
  });
  return { ...base, status: scores.length ? 'ok' : 'no_candidates', profile, scores };
}
