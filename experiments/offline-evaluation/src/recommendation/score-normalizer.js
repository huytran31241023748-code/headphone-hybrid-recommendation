// Pure per-user/per-method normalization. The caller supplies eligible candidates.
// Missing scores stay null; zero is a valid normalized score, never missing data.
export function normalizeScores(scores) {
  if (!Array.isArray(scores)) throw new TypeError('scores must be an array');
  const seen = new Set();
  let min = Infinity, max = -Infinity;
  for (const item of scores) {
    if (!item || typeof item.product_id !== 'string' || !item.product_id.trim()) {
      throw new TypeError('Each score needs a non-empty product_id');
    }
    if (seen.has(item.product_id)) throw new TypeError(`Duplicate score: ${item.product_id}`);
    seen.add(item.product_id);
    if (item.score !== null && !Number.isFinite(item.score)) {
      throw new TypeError('score must be a finite number or null');
    }
    if (item.score !== null) { min = Math.min(min, item.score); max = Math.max(max, item.score); }
  }
  // Scale first when opposite extreme values make max-min overflow.
  const range = max - min;
  const scale = Math.max(Math.abs(min), Math.abs(max));
  return scores.map(item => {
    let normalized = null;
    if (item.score !== null) {
      normalized = min === max ? 0 : Number.isFinite(range)
        ? (item.score - min) / range
        : (item.score / scale - min / scale) / (max / scale - min / scale);
    }
    return { ...item, raw_score: item.score, score: normalized,
      status: normalized === null ? 'missing_score' : 'scored' };
  });
}
