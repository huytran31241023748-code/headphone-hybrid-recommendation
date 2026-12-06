// Receives normalized [0,1] scores, never raw CBF cosine / UBCF stars.
// Does not normalize, rank, truncate, read storage or create fallback products.
function indexScores(scores, name) {
  if (!Array.isArray(scores)) throw new TypeError(`${name} must be an array`);
  const indexed = new Map();
  for (const item of scores) {
    if (!item || typeof item.product_id !== 'string' || !item.product_id.trim()) {
      throw new TypeError('Each score needs a non-empty product_id');
    }
    if (indexed.has(item.product_id)) throw new TypeError(`Duplicate score: ${item.product_id}`);
    if (item.score !== null && (!Number.isFinite(item.score) || item.score < 0 || item.score > 1)) {
      throw new RangeError('Hybrid inputs must be normalized scores in [0,1] or null');
    }
    indexed.set(item.product_id, item);
  }
  return indexed;
}

export function combineHybridScores({ cbfScores, ubcfScores, alpha } = {}) {
  if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) throw new RangeError('alpha must be in [0,1]');
  const cbf = indexScores(cbfScores, 'cbfScores');
  const ubcf = indexScores(ubcfScores, 'ubcfScores');
  const ids = [...new Set([...cbf.keys(), ...ubcf.keys()])].sort();
  return ids.map(product_id => {
    const c = cbf.get(product_id), u = ubcf.get(product_id);
    const cScore = c?.score ?? null, uScore = u?.score ?? null;
    const hasC = cScore !== null, hasU = uScore !== null;
    const method = hasC && hasU ? 'hybrid' : hasC ? 'cbf' : hasU ? 'ubcf' : null;
    const score = hasC && hasU ? alpha * cScore + (1 - alpha) * uScore : cScore ?? uScore;
    // Explain only active contributions. Preserve both original evidence objects
    // separately so conflicting fields are never silently overwritten.
    const cActive = hasC && (!hasU || alpha > 0);
    const uActive = hasU && (!hasC || alpha < 1);
    const evidence = {};
    if (cActive && c.evidence && typeof c.evidence === 'object') {
      if (Array.isArray(c.evidence.matched_features)) evidence.matched_features = [...c.evidence.matched_features];
      if (typeof c.evidence.reason === 'string') evidence.reason = c.evidence.reason;
    }
    if (uActive && Number.isInteger(u.evidence?.neighbor_count) && u.evidence.neighbor_count > 0) {
      evidence.neighbor_count = u.evidence.neighbor_count;
    }
    return { product_id, score, status: score === null ? 'missing_score' : 'scored', method,
      cbf_score: cScore, ubcf_score: uScore, alpha, evidence,
      component_evidence: { cbf: hasC ? c.evidence ?? null : null, ubcf: hasU ? u.evidence ?? null : null } };
  });
}
