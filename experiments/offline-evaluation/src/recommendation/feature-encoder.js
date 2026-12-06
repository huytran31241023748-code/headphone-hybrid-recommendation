// 7-dimensional encoder adapted from the original CBF contribution.
export const FEATURE_NAMES = [
  "wear_in_ear", "wear_on_ear", "wear_over_ear",
  "connection_bluetooth", "connection_wired", "anc", "price_minmax"
];

function asNumber(value, field, productId) {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) {
    throw new Error(`Invalid or missing ${field} for product ${productId}`);
  }
  return n;
}

export function encodeProducts(products, options = {}) {
  if (!Array.isArray(products)) {
    throw new Error("products must be an array");
  }
  if (!products.length) return { products: [], minPrice: null, maxPrice: null, featureNames: FEATURE_NAMES };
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
