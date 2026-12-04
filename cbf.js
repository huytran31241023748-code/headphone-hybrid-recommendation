/**
 * Content-based Filtering (CBF) for headphone recommendations.
 * CommonJS module; no third-party dependencies.
 *
 * Feature vector (fixed order, 7 dimensions):
 * [wear_in_ear, wear_on_ear, wear_over_ear,
 *  connection_bluetooth, connection_wired, anc, price_minmax]
 *
 * Project rules:
 * - profile uses ratings >= 4, weighted by the original 1..5 rating;
 * - price is Min-Max normalized over the supplied product catalog;
 * - "Both" connection activates Bluetooth and Wired dimensions;
 * - battery_hours, water_resistance, microphone, color, brand, image and
 *   description are not part of the 7-dimensional CBF vector;
 * - products already rated by the target user are excluded;
 * - no qualifying positive rating => NEW_PROFILE_REQUIRED;
 * - output score is an internal cosine score, never a user star rating.
 */

const FEATURE_NAMES = [
  "wear_in_ear", "wear_on_ear", "wear_over_ear",
  "connection_bluetooth", "connection_wired", "anc", "price_minmax"
];
const POSITIVE_RATING_MIN = 4;
const TOP_N_DEFAULT = 5;

function asNumber(value, field, productId) {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) {
    throw new Error(`Invalid or missing ${field} for product ${productId}`);
  }
  return n;
}

function normalizeProducts(products) {
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error("products must be a non-empty array");
  }
  const ids = new Set();
  const prepared = products.map((p) => {
    if (!p || typeof p !== "object") throw new Error("Each product must be an object");
    const id = String(p.product_id || "").trim();
    if (!id) throw new Error("product_id is required");
    if (ids.has(id)) throw new Error(`Duplicate product_id: ${id}`);
    ids.add(id);

    const wear = String(p.wear_type || "").trim();
    if (!["In-ear", "On-ear", "Over-ear"].includes(wear)) {
      throw new Error(`Unsupported wear_type "${wear}" for ${id}`);
    }
    const connection = String(p.connection || "").trim();
    if (!["Bluetooth", "Wired", "Both"].includes(connection)) {
      throw new Error(`Unsupported connection "${connection}" for ${id}`);
    }
    const anc = asNumber(p.anc, "anc", id);
    if (![0, 1].includes(anc)) throw new Error(`anc must be 0 or 1 for ${id}`);
    const price = asNumber(p.price_vnd, "price_vnd", id);
    if (price < 0) throw new Error(`price_vnd cannot be negative for ${id}`);
    return { ...p, product_id: id, wear_type: wear, connection, anc, price_vnd: price };
  });

  const prices = prepared.map(p => p.price_vnd);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const priceRange = maxPrice - minPrice;

  const withVectors = prepared.map(p => {
    const wear = [
      p.wear_type === "In-ear" ? 1 : 0,
      p.wear_type === "On-ear" ? 1 : 0,
      p.wear_type === "Over-ear" ? 1 : 0
    ];
    const conn = [
      p.connection === "Bluetooth" || p.connection === "Both" ? 1 : 0,
      p.connection === "Wired" || p.connection === "Both" ? 1 : 0
    ];
    const priceMinMax = priceRange === 0 ? 0 : (p.price_vnd - minPrice) / priceRange;
    const vector = [...wear, ...conn, p.anc, priceMinMax];
    return { ...p, _cbfVector: vector };
  });

  return { products: withVectors, minPrice, maxPrice, featureNames: FEATURE_NAMES };
}

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
    throw new Error("Cosine vectors must have the same length");
  }
  const dot = a.reduce((sum, x, i) => sum + x * b[i], 0);
  const normA = Math.sqrt(a.reduce((sum, x) => sum + x * x, 0));
  const normB = Math.sqrt(b.reduce((sum, x) => sum + x * x, 0));
  if (normA === 0 || normB === 0) return null;
  return dot / (normA * normB);
}

function validateRatings(ratings, productIds) {
  if (!Array.isArray(ratings)) throw new Error("ratings must be an array");
  const seen = new Set();
  return ratings.map((r) => {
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
  const labels = [
    ["Kiểu đeo in-ear", "Kiểu đeo on-ear", "Kiểu đeo over-ear"],
    ["Kết nối Bluetooth", "Kết nối có dây"],
    ["ANC"]
  ];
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

function recommendContentBased({
  userId, products, ratings, topN = TOP_N_DEFAULT
}) {
  if (!userId) throw new Error("userId is required");
  if (!Number.isInteger(topN) || topN < 1) throw new Error("topN must be a positive integer");

  const catalog = normalizeProducts(products);
  const productById = new Map(catalog.products.map(p => [p.product_id, p]));
  const cleanRatings = validateRatings(ratings, new Set(productById.keys()));
  const userRatings = cleanRatings.filter(r => r.user_id === String(userId));
  const profile = buildUserProfile(String(userId), cleanRatings, productById);

  if (!profile) {
    return {
      status: userRatings.length ? "NO_POSITIVE_HISTORY" : "NEW_USER",
      method: "CBF",
      user_id: String(userId),
      message: "Chưa có đánh giá từ 4 sao trở lên để xây dựng hồ sơ sở thích.",
      recommendations: []
    };
  }

  const ratedIds = new Set(userRatings.map(r => r.product_id));
  const candidates = catalog.products
    .filter(p => !ratedIds.has(p.product_id))
    .map(p => {
      const score = cosineSimilarity(profile, p._cbfVector);
      return {
        product_id: p.product_id,
        name: p.name,
        score,
        reason: explainMatch(profile, p),
        _tie: p.product_id
      };
    })
    .filter(x => Number.isFinite(x.score))
    .sort((a, b) => (b.score - a.score) || a._tie.localeCompare(b._tie))
    .slice(0, topN)
    .map((x, i) => ({
      product_id: x.product_id,
      name: x.name,
      score: Number(x.score.toFixed(6)),
      rank: i + 1,
      reason: x.reason
    }));

  return {
    status: candidates.length ? "OK" : "NO_CANDIDATES",
    method: "CBF",
    user_id: String(userId),
    profile,
    feature_names: FEATURE_NAMES,
    price_min_vnd: catalog.minPrice,
    price_max_vnd: catalog.maxPrice,
    recommendations: candidates
  };
}

module.exports = {
  FEATURE_NAMES,
  POSITIVE_RATING_MIN,
  normalizeProducts,
  cosineSimilarity,
  recommendContentBased
};
