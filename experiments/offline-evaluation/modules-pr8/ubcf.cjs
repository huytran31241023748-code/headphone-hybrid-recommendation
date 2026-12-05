/**
 * User-based Collaborative Filtering (UBCF) cho hệ thống gợi ý tai nghe.
 * CommonJS module, chỉ dùng JavaScript thuần của Node.js, không cần thư viện ngoài.
 *
 * Phương pháp (theo mục 2.6 và ví dụ "MEMORIA LAB - UBCF.xlsx"):
 * 1. Ma trận người dùng – sản phẩm: chỉ lưu ô đã có rating; ô chưa đánh giá
 *    không tồn tại trong Map (đọc ra là null), không bao giờ được thay bằng 0.
 * 2. Pearson Correlation tính trên tập sản phẩm hai người cùng đánh giá I_uv;
 *    trung bình trong Pearson tính riêng trên I_uv.
 * 3. Láng giềng hợp lệ: |I_uv| >= minCommon, Pearson xác định (mẫu số khác 0)
 *    và sim(u,v) > 0. Với từng sản phẩm i: chỉ xét láng giềng hợp lệ đã đánh giá i,
 *    lấy tối đa k người có sim cao nhất (bằng nhau thì user_id tăng dần).
 * 4. Dự đoán: p(u,i) = r̄_u + Σ sim(u,v)·(r_v,i − r̄_v) / Σ |sim(u,v)|,
 *    r̄_u và r̄_v là trung bình trên toàn bộ rating huấn luyện của từng người;
 *    kết quả được giới hạn trong thang [1; 5].
 *
 * Module chỉ nhận dữ liệu huấn luyện (trainRatings). Không truyền tập kiểm tra
 * vào đây; tập kiểm tra chỉ dùng trong evaluation.js sau khi đã có danh sách gợi ý.
 */

const RATING_MIN = 1;
const RATING_MAX = 5;

// Giá trị theo ví dụ UBCF đã thống nhất (m = 3; k = 10).
// Mục 2.6 cho phép thử m ∈ {3, 5} và k ∈ {10, 20, 30}: truyền qua params.
const DEFAULT_PARAMS = { minCommon: 3, k: 10 };
const TOP_N_DEFAULT = 5;

// Trạng thái cấp người dùng
const STATUS = {
  OK: "OK",                                     // có ít nhất một sản phẩm được dự đoán
  NEW_USER: "NEW_USER",                         // người dùng chưa có rating huấn luyện
  NO_CANDIDATES: "NO_CANDIDATES",               // không còn sản phẩm ứng viên chưa đánh giá
  INSUFFICIENT_OVERLAP: "INSUFFICIENT_OVERLAP", // không ai có đủ minCommon sản phẩm chung
  NO_SIMILAR_USER: "NO_SIMILAR_USER",           // có người đủ sản phẩm chung nhưng không ai có sim > 0
  NO_PREDICTION: "NO_PREDICTION"                // có láng giềng nhưng không ai đánh giá sản phẩm ứng viên
};

// Trạng thái cấp sản phẩm và lý do loại một người dùng khỏi tập láng giềng
const ITEM_STATUS = { OK: "OK", NO_NEIGHBOR: "NO_NEIGHBOR" };
const EXCLUDE_REASON = {
  INSUFFICIENT_OVERLAP: "INSUFFICIENT_OVERLAP", // |I_uv| < minCommon
  UNDEFINED_SIMILARITY: "UNDEFINED_SIMILARITY", // mẫu số Pearson = 0
  NON_POSITIVE_SIMILARITY: "NON_POSITIVE_SIMILARITY" // sim <= 0
};

// ---------------------------------------------------------------------------
// 1. Kiểm tra và ánh xạ dữ liệu đầu vào
// ---------------------------------------------------------------------------

/**
 * Ánh xạ bản ghi có tên trường khác (ví dụ dữ liệu bàn giao dùng "userId",
 * "maSP", "diem") về cấu trúc chuẩn { user_id, product_id, rating }.
 * Không sửa giá trị mã định danh, chỉ đổi tên trường.
 */
function mapRatingFields(rows, fieldMap = {}) {
  if (!Array.isArray(rows)) throw new Error("rows must be an array");
  const f = { user_id: "user_id", product_id: "product_id", rating: "rating", ...fieldMap };
  return rows.map(row => ({
    user_id: row[f.user_id],
    product_id: row[f.product_id],
    rating: row[f.rating]
  }));
}

function toId(value, field, index) {
  if (value === null || value === undefined || String(value).trim() === "") {
    throw new Error(`Missing ${field} at rating #${index}`);
  }
  return String(value).trim();
}

/**
 * Kiểm tra rating: user_id, product_id bắt buộc; rating là số nguyên 1–5;
 * không trùng cặp user_id–product_id. Dữ liệu sai thì báo lỗi, không tự sửa.
 */
function validateRatings(ratings, label = "ratings") {
  if (!Array.isArray(ratings)) throw new Error(`${label} must be an array`);
  const seen = new Set();
  return ratings.map((r, index) => {
    if (!r || typeof r !== "object") throw new Error(`Invalid record at ${label} #${index}`);
    const userId = toId(r.user_id, "user_id", index);
    const productId = toId(r.product_id, "product_id", index);
    const raw = r.rating;
    const rating = (raw === null || raw === undefined || raw === "") ? NaN : Number(raw);
    if (!Number.isInteger(rating) || rating < RATING_MIN || rating > RATING_MAX) {
      throw new Error(`rating must be an integer from ${RATING_MIN} to ${RATING_MAX} (${userId}, ${productId}): ${raw}`);
    }
    const key = `${userId}::${productId}`;
    if (seen.has(key)) throw new Error(`Duplicate user-product rating in ${label}: ${key}`);
    seen.add(key);
    return { user_id: userId, product_id: productId, rating };
  });
}

function validateParams(params = {}) {
  const p = { ...DEFAULT_PARAMS, ...params };
  if (!Number.isInteger(p.minCommon) || p.minCommon < 2) {
    throw new Error("minCommon must be an integer >= 2 (Pearson needs at least 2 common items)");
  }
  if (!Number.isInteger(p.k) || p.k < 1) throw new Error("k must be a positive integer");
  return { minCommon: p.minCommon, k: p.k };
}

// ---------------------------------------------------------------------------
// 2. Ma trận người dùng – sản phẩm
// ---------------------------------------------------------------------------

/**
 * Trả về Map<user_id, Map<product_id, rating>>.
 * Ô chưa đánh giá KHÔNG được lưu, nên getRating trả về null (không phải 0).
 */
function buildRatingMatrix(cleanRatings) {
  const matrix = new Map();
  for (const r of cleanRatings) {
    if (!matrix.has(r.user_id)) matrix.set(r.user_id, new Map());
    matrix.get(r.user_id).set(r.product_id, r.rating);
  }
  return matrix;
}

function getRating(matrix, userId, productId) {
  const row = matrix.get(userId);
  return row && row.has(productId) ? row.get(productId) : null;
}

/** Bảng ma trận dạng mảng để in/đối chiếu với Excel; ô thiếu là null. */
function matrixToTable(matrix, userIds, productIds) {
  return userIds.map(u => ({
    user_id: u,
    ratings: productIds.map(p => getRating(matrix, u, p))
  }));
}

/** Trung bình rating trên toàn bộ sản phẩm người dùng đã đánh giá (null nếu chưa có). */
function userMean(matrix, userId) {
  const row = matrix.get(userId);
  if (!row || row.size === 0) return null;
  let sum = 0;
  for (const v of row.values()) sum += v;
  return sum / row.size;
}

// ---------------------------------------------------------------------------
// 3. Pearson Correlation từng bước
// ---------------------------------------------------------------------------

/**
 * Tính Pearson giữa u và v trên tập sản phẩm cùng đánh giá, trả về đầy đủ
 * các bước để đối chiếu với Excel và tính tay.
 * similarity = null khi không đủ minCommon sản phẩm chung hoặc mẫu số = 0.
 */
function pearsonDetail(matrix, u, v, minCommon = DEFAULT_PARAMS.minCommon) {
  const rowU = matrix.get(u) || new Map();
  const rowV = matrix.get(v) || new Map();

  // Bước 1: tập sản phẩm cùng đánh giá I_uv
  const common = [...rowU.keys()].filter(p => rowV.has(p)).sort();
  const result = {
    user_u: u, user_v: v, common_items: common, common_count: common.length,
    mean_u_common: null, mean_v_common: null, steps: [],
    numerator: null, sum_sq_u: null, sum_sq_v: null, denominator: null,
    similarity: null, exclude_reason: null
  };
  if (common.length < minCommon) {
    result.exclude_reason = EXCLUDE_REASON.INSUFFICIENT_OVERLAP;
    return result;
  }

  // Bước 2: trung bình của mỗi người trên I_uv
  const meanU = common.reduce((s, p) => s + rowU.get(p), 0) / common.length;
  const meanV = common.reduce((s, p) => s + rowV.get(p), 0) / common.length;

  // Bước 3: độ lệch, tích độ lệch và bình phương độ lệch
  let numerator = 0, sumSqU = 0, sumSqV = 0;
  for (const p of common) {
    const du = rowU.get(p) - meanU;
    const dv = rowV.get(p) - meanV;
    numerator += du * dv;
    sumSqU += du * du;
    sumSqV += dv * dv;
    result.steps.push({
      product_id: p, r_u: rowU.get(p), r_v: rowV.get(p),
      dev_u: du, dev_v: dv, product: du * dv, sq_u: du * du, sq_v: dv * dv
    });
  }

  // Bước 4: tử số, mẫu số và hệ số tương đồng
  const denominator = Math.sqrt(sumSqU) * Math.sqrt(sumSqV);
  Object.assign(result, {
    mean_u_common: meanU, mean_v_common: meanV,
    numerator, sum_sq_u: sumSqU, sum_sq_v: sumSqV, denominator
  });
  // Sai số dấu phẩy động: coi mẫu số rất nhỏ là 0 (người chấm mọi SP chung bằng nhau)
  if (denominator < 1e-12) {
    result.exclude_reason = EXCLUDE_REASON.UNDEFINED_SIMILARITY;
    return result;
  }
  result.similarity = numerator / denominator;
  if (!(result.similarity > 0)) result.exclude_reason = EXCLUDE_REASON.NON_POSITIVE_SIMILARITY;
  return result;
}

// ---------------------------------------------------------------------------
// 4. Láng giềng và dự đoán
// ---------------------------------------------------------------------------

/** Tính Pearson giữa userId và mọi người dùng khác trong dữ liệu huấn luyện. */
function computeSimilarities(matrix, userId, minCommon) {
  const valid = [];
  const excluded = [];
  for (const other of [...matrix.keys()].sort()) {
    if (other === userId) continue;
    const d = pearsonDetail(matrix, userId, other, minCommon);
    if (d.exclude_reason) {
      excluded.push({ user_id: other, common_count: d.common_count, similarity: d.similarity, reason: d.exclude_reason });
    } else {
      valid.push({ user_id: other, common_count: d.common_count, similarity: d.similarity });
    }
  }
  // sim giảm dần; bằng nhau thì user_id tăng dần (giống quy tắc phụ trong Excel)
  valid.sort((a, b) => (b.similarity - a.similarity) || a.user_id.localeCompare(b.user_id));
  return { valid, excluded };
}

/**
 * Dự đoán điểm của userId cho một sản phẩm, trả về đủ các thành phần tính toán.
 * Không có láng giềng phù hợp => predicted_rating = null, status NO_NEIGHBOR.
 */
function predictItem(matrix, userId, productId, validNeighbors, k) {
  const meanU = userMean(matrix, userId);
  const neighbors = validNeighbors
    .filter(n => getRating(matrix, n.user_id, productId) !== null)
    .slice(0, k)
    .map(n => {
      const rating = getRating(matrix, n.user_id, productId);
      const meanV = userMean(matrix, n.user_id);
      return {
        user_id: n.user_id,
        similarity: n.similarity,
        common_count: n.common_count,
        rating,
        mean: meanV,
        deviation: rating - meanV,
        weighted_deviation: n.similarity * (rating - meanV)
      };
    });

  const numerator = neighbors.reduce((s, n) => s + n.weighted_deviation, 0);
  const denominator = neighbors.reduce((s, n) => s + Math.abs(n.similarity), 0);
  if (neighbors.length === 0 || denominator === 0) {
    return {
      product_id: productId, status: ITEM_STATUS.NO_NEIGHBOR, user_mean: meanU,
      numerator: null, denominator: null, raw_prediction: null,
      predicted_rating: null, neighbors: []
    };
  }
  const raw = meanU + numerator / denominator;
  const clipped = Math.min(RATING_MAX, Math.max(RATING_MIN, raw));
  return {
    product_id: productId, status: ITEM_STATUS.OK, user_mean: meanU,
    numerator, denominator, raw_prediction: raw,
    predicted_rating: clipped, neighbors
  };
}

function round6(x) {
  return x === null || x === undefined ? null : Number(x.toFixed(6));
}

/**
 * Hàm chính của module.
 * @param {object}   input
 * @param {string}   input.userId              người dùng cần gợi ý
 * @param {object[]} input.trainRatings        CHỈ tập huấn luyện [{user_id, product_id, rating}]
 * @param {string[]} input.candidateProductIds danh sách sản phẩm ứng viên
 * @param {object}   [input.params]            { minCommon, k }
 * @param {number|null} [input.topN=5]         số sản phẩm trả về; null = trả tất cả SP dự đoán được
 * @param {boolean}  [input.includeDetails]    true: trả thêm bước tính từng sản phẩm
 */
function recommendUserBased({
  userId, trainRatings, candidateProductIds, params, topN = TOP_N_DEFAULT, includeDetails = false
} = {}) {
  if (userId === null || userId === undefined || String(userId).trim() === "") {
    throw new Error("userId is required");
  }
  if (!Array.isArray(candidateProductIds)) throw new Error("candidateProductIds must be an array");
  if (topN !== null && (!Number.isInteger(topN) || topN < 1)) {
    throw new Error("topN must be a positive integer or null");
  }
  const p = validateParams(params);
  const uid = String(userId).trim();
  const clean = validateRatings(trainRatings, "trainRatings");
  const matrix = buildRatingMatrix(clean);

  const base = {
    user_id: uid,
    method: "UBCF",
    params: { similarity: "Pearson", min_common: p.minCommon, k: p.k, top_n: topN },
    user_rating_count: matrix.has(uid) ? matrix.get(uid).size : 0,
    user_mean: round6(userMean(matrix, uid)),
    recommendations: [],
    unpredicted: [],
    neighbor_summary: null
  };

  // Trường hợp 1: người dùng mới
  if (!matrix.has(uid)) {
    return { ...base, status: STATUS.NEW_USER, message: "Người dùng chưa có rating trong tập huấn luyện." };
  }

  // Loại sản phẩm người dùng đã đánh giá; giữ nguyên mã và bỏ mã trùng
  const rated = matrix.get(uid);
  const candidates = [...new Set(candidateProductIds.map(x => String(x).trim()))]
    .filter(pid => pid !== "" && !rated.has(pid));

  // Trường hợp 5: không còn sản phẩm ứng viên
  if (candidates.length === 0) {
    return { ...base, status: STATUS.NO_CANDIDATES, message: "Không còn sản phẩm ứng viên chưa được đánh giá." };
  }

  const { valid, excluded } = computeSimilarities(matrix, uid, p.minCommon);
  const countBy = reason => excluded.filter(e => e.reason === reason).length;
  base.neighbor_summary = {
    users_checked: valid.length + excluded.length,
    valid_neighbors: valid.length,
    excluded_insufficient_overlap: countBy(EXCLUDE_REASON.INSUFFICIENT_OVERLAP),
    excluded_undefined_similarity: countBy(EXCLUDE_REASON.UNDEFINED_SIMILARITY),
    excluded_non_positive_similarity: countBy(EXCLUDE_REASON.NON_POSITIVE_SIMILARITY)
  };

  // Trường hợp 2 và 3: không có láng giềng hợp lệ
  if (valid.length === 0) {
    const allOverlap = excluded.every(e => e.reason === EXCLUDE_REASON.INSUFFICIENT_OVERLAP);
    return allOverlap
      ? { ...base, status: STATUS.INSUFFICIENT_OVERLAP, message: `Không có người dùng nào có từ ${p.minCommon} sản phẩm đánh giá chung.` }
      : { ...base, status: STATUS.NO_SIMILAR_USER, message: "Không có người dùng nào có độ tương đồng Pearson dương." };
  }

  // Dự đoán cho từng sản phẩm ứng viên
  const predictions = [];
  const unpredicted = [];
  for (const pid of candidates) {
    const item = predictItem(matrix, uid, pid, valid, p.k);
    if (item.status === ITEM_STATUS.OK) predictions.push(item);
    else unpredicted.push({ product_id: pid, status: item.status });
  }

  // Xếp hạng theo điểm dự đoán giảm dần; bằng nhau thì product_id tăng dần
  predictions.sort((a, b) => (b.predicted_rating - a.predicted_rating) || a.product_id.localeCompare(b.product_id));
  const selected = topN === null ? predictions : predictions.slice(0, topN);
  const recommendations = selected.map((x, i) => {
    const out = {
      product_id: x.product_id,
      rating_type: "PREDICTED",
      predicted_rating: round6(x.predicted_rating),
      rank: i + 1,
      neighbor_count: x.neighbors.length,
      neighbors: x.neighbors.map(n => ({ user_id: n.user_id, similarity: round6(n.similarity), rating: n.rating }))
    };
    if (includeDetails) {
      out.details = {
        user_mean: x.user_mean, numerator: x.numerator, denominator: x.denominator,
        raw_prediction: x.raw_prediction, neighbors: x.neighbors
      };
    }
    return out;
  });

  // Trường hợp 4 và 6: có láng giềng nhưng không dự đoán được sản phẩm nào
  if (recommendations.length === 0) {
    return {
      ...base, status: STATUS.NO_PREDICTION, unpredicted,
      message: "Không láng giềng nào đã đánh giá các sản phẩm ứng viên; không đủ căn cứ tạo điểm dự đoán."
    };
  }
  return { ...base, status: STATUS.OK, recommendations, unpredicted };
}

module.exports = {
  RATING_MIN,
  RATING_MAX,
  DEFAULT_PARAMS,
  STATUS,
  ITEM_STATUS,
  EXCLUDE_REASON,
  mapRatingFields,
  validateRatings,
  buildRatingMatrix,
  getRating,
  matrixToTable,
  userMean,
  pearsonDetail,
  computeSimilarities,
  predictItem,
  recommendUserBased
};
