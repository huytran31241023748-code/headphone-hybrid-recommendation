/**
 * Hàm đánh giá dùng chung cho Content-based (CBF), Collaborative (UBCF) và Hybrid.
 * CommonJS, chỉ dùng module có sẵn của Node.js.
 *
 * Quy ước (cần Quang xác nhận trong tài liệu thực nghiệm, xem README_Vu_Huy.md):
 * - Sản phẩm phù hợp của người dùng u = sản phẩm trong TẬP KIỂM TRA của u có
 *   rating >= relevantThreshold (mặc định 4, cùng ngưỡng "tích cực" của CBF).
 * - Precision@K luôn chia cho K, kể cả khi danh sách trả về ít hơn K sản phẩm;
 *   vị trí còn thiếu không được tính là phù hợp.
 * - Recall@K = null khi người dùng không có sản phẩm phù hợp trong tập kiểm tra;
 *   trường hợp này bị loại khỏi trung bình Recall và được đếm riêng.
 * - Tập kiểm tra chỉ được dùng sau khi đã có danh sách gợi ý.
 */

const DEFAULT_K = 5;
const DEFAULT_RELEVANT_THRESHOLD = 4;

function checkK(k) {
  if (!Number.isInteger(k) || k < 1) throw new Error("k must be a positive integer");
}

/** Lấy danh sách product_id theo thứ tự từ kết quả của bất kỳ module nào. */
function toProductIds(recommendations) {
  if (!Array.isArray(recommendations)) throw new Error("recommendations must be an array");
  return recommendations.map(x => (typeof x === "object" && x !== null ? String(x.product_id) : String(x)));
}

/** Tập sản phẩm phù hợp của userId trong tập kiểm tra. */
function getRelevantItems(testRatings, userId, relevantThreshold = DEFAULT_RELEVANT_THRESHOLD) {
  if (!Array.isArray(testRatings)) throw new Error("testRatings must be an array");
  const uid = String(userId);
  return new Set(
    testRatings
      .filter(r => String(r.user_id) === uid && Number(r.rating) >= relevantThreshold)
      .map(r => String(r.product_id))
  );
}

/** Số sản phẩm phù hợp nằm trong K vị trí đầu (mã trùng chỉ tính một lần). */
function countHits(recommendedIds, relevantSet, k = DEFAULT_K) {
  checkK(k);
  const topK = [...new Set(toProductIds(recommendedIds).slice(0, k))];
  return topK.filter(id => relevantSet.has(id)).length;
}

/** Precision@K = số SP phù hợp trong Top-K / K (mẫu số luôn là K). */
function precisionAtK(recommendedIds, relevantSet, k = DEFAULT_K) {
  return countHits(recommendedIds, relevantSet, k) / k;
}

/** Recall@K = số SP phù hợp trong Top-K / tổng SP phù hợp; null nếu tổng = 0. */
function recallAtK(recommendedIds, relevantSet, k = DEFAULT_K) {
  if (relevantSet.size === 0) return null;
  return countHits(recommendedIds, relevantSet, k) / relevantSet.size;
}

/**
 * Đánh giá một người dùng.
 * result: đối tượng trả về từ module (có recommendations, status) hoặc mảng product_id.
 */
function evaluateUser({ userId, result, testRatings, k = DEFAULT_K, relevantThreshold = DEFAULT_RELEVANT_THRESHOLD }) {
  const recs = Array.isArray(result) ? result : (result && result.recommendations) || [];
  const ids = toProductIds(recs);
  const relevant = getRelevantItems(testRatings, userId, relevantThreshold);
  const hits = countHits(ids, relevant, k);
  return {
    user_id: String(userId),
    status: Array.isArray(result) ? null : (result && result.status) || null,
    fallback_used: Array.isArray(result) || !result || result.fallback_used === undefined ? null : Boolean(result.fallback_used),
    returned_count: Math.min(ids.length, k),
    relevant_count: relevant.size,
    hits,
    precision: hits / k,
    recall: relevant.size === 0 ? null : hits / relevant.size
  };
}

/**
 * Tổng hợp kết quả trên nhiều người dùng (trung bình cộng theo người dùng).
 * Precision: trung bình trên mọi người dùng được đánh giá.
 * Recall: trung bình trên người dùng có recall khác null; báo số người bị loại.
 */
function summarizeEvaluation(userResults, k = DEFAULT_K) {
  if (!Array.isArray(userResults)) throw new Error("userResults must be an array");
  const n = userResults.length;
  const mean = arr => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null);
  const recalls = userResults.filter(r => r.recall !== null).map(r => r.recall);
  const statusCounts = {};
  for (const r of userResults) {
    const key = r.status === null ? "UNKNOWN" : r.status;
    statusCounts[key] = (statusCounts[key] || 0) + 1;
  }
  const withFallbackInfo = userResults.filter(r => r.fallback_used !== null);
  const withResult = userResults.filter(r => r.returned_count > 0).length;
  const full = userResults.filter(r => r.returned_count >= k).length;
  return {
    k,
    users_evaluated: n,
    precision_at_k: mean(userResults.map(r => r.precision)),
    recall_at_k: mean(recalls),
    users_in_recall: recalls.length,
    users_excluded_from_recall: n - recalls.length,
    users_with_results: withResult,
    users_with_full_k: full,
    users_without_results: n - withResult,
    return_rate: n ? withResult / n : null,
    full_k_rate: n ? full / n : null,
    fallback_users: withFallbackInfo.length ? withFallbackInfo.filter(r => r.fallback_used).length : null,
    fallback_rate: withFallbackInfo.length ? withFallbackInfo.filter(r => r.fallback_used).length / withFallbackInfo.length : null,
    status_counts: statusCounts
  };
}

/**
 * Đo thời gian chạy một hàm thuật toán (ms) bằng process.hrtime.bigint().
 * Đọc file / chuẩn bị dữ liệu phải làm TRƯỚC khi gọi hàm này.
 * warmup lần chạy đầu không tính; repeat lần chạy sau được ghi nhận.
 */
function measureTime(fn, { repeat = 10, warmup = 1 } = {}) {
  if (typeof fn !== "function") throw new Error("fn must be a function");
  if (!Number.isInteger(repeat) || repeat < 1) throw new Error("repeat must be a positive integer");
  if (!Number.isInteger(warmup) || warmup < 0) throw new Error("warmup must be a non-negative integer");
  for (let i = 0; i < warmup; i++) fn();
  const runs = [];
  let lastResult;
  for (let i = 0; i < repeat; i++) {
    const start = process.hrtime.bigint();
    lastResult = fn();
    const end = process.hrtime.bigint();
    runs.push(Number(end - start) / 1e6);
  }
  const sorted = [...runs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return {
    repeat,
    warmup,
    runs_ms: runs,
    mean_ms: runs.reduce((s, x) => s + x, 0) / runs.length,
    median_ms: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
    min_ms: sorted[0],
    max_ms: sorted[sorted.length - 1],
    result: lastResult
  };
}

/**
 * Chạy và đánh giá một phương pháp trên danh sách người dùng theo cùng một cách.
 * recommendFn(userId) phải chỉ dùng dữ liệu huấn luyện và trả về kết quả của module.
 * Thời gian mỗi người dùng chỉ đo lời gọi recommendFn.
 */
function evaluateMethod({ userIds, recommendFn, testRatings, k = DEFAULT_K, relevantThreshold = DEFAULT_RELEVANT_THRESHOLD, repeat = 1, warmup = 0 }) {
  if (!Array.isArray(userIds)) throw new Error("userIds must be an array");
  const perUser = [];
  const times = [];
  for (const userId of userIds) {
    const t = measureTime(() => recommendFn(userId), { repeat, warmup });
    times.push(t.mean_ms);
    perUser.push(evaluateUser({ userId, result: t.result, testRatings, k, relevantThreshold }));
  }
  const summary = summarizeEvaluation(perUser, k);
  summary.relevant_threshold = relevantThreshold;
  summary.time_ms_per_user_mean = times.length ? times.reduce((s, x) => s + x, 0) / times.length : null;
  summary.time_ms_total = times.reduce((s, x) => s + x, 0);
  return { summary, perUser };
}

/** Kiểm tra rò rỉ: cặp user–product xuất hiện ở cả train và test. */
function findSplitOverlap(trainRatings, testRatings) {
  const trainKeys = new Set(trainRatings.map(r => `${r.user_id}::${r.product_id}`));
  return testRatings.filter(r => trainKeys.has(`${r.user_id}::${r.product_id}`))
    .map(r => ({ user_id: String(r.user_id), product_id: String(r.product_id) }));
}

module.exports = {
  DEFAULT_K,
  DEFAULT_RELEVANT_THRESHOLD,
  getRelevantItems,
  countHits,
  precisionAtK,
  recallAtK,
  evaluateUser,
  summarizeEvaluation,
  measureTime,
  evaluateMethod,
  findSplitOverlap
};
