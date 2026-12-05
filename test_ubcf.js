/**
 * Kiểm thử module UBCF và các hàm đánh giá.
 * Chạy: node test_ubcf.js
 *
 * DỮ LIỆU MINH HỌA – KHÔNG PHẢI DỮ LIỆU THỰC NGHIỆM.
 * Người dùng A–I là mã minh họa (không phải user_id chính thức Uxxx);
 * ma trận A–G giống sheet 1_MaTran của "MEMORIA LAB - UBCF.xlsx",
 * thêm I (chỉ 2 rating) để minh họa thiếu sản phẩm chung; H là người dùng mới.
 */
const assert = require("node:assert/strict");
const ubcf = require("./ubcf");
const ev = require("./evaluation");

const { recommendUserBased, pearsonDetail, buildRatingMatrix, validateRatings, getRating, userMean, STATUS } = ubcf;

// ---------------- Dữ liệu minh họa (giống UBCF_Doi_Chieu.xlsx, sheet 1_DuLieu) ----------------
const TRAIN = [
  ["A", "HP001", 5], ["A", "HP003", 4], ["A", "HP005", 2],
  ["B", "HP001", 4], ["B", "HP002", 5], ["B", "HP003", 4], ["B", "HP005", 1],
  ["C", "HP001", 5], ["C", "HP002", 4], ["C", "HP003", 4], ["C", "HP005", 3],
  ["D", "HP001", 2], ["D", "HP002", 2], ["D", "HP003", 3], ["D", "HP004", 5], ["D", "HP005", 5],
  ["E", "HP002", 3], ["E", "HP004", 4], ["E", "HP005", 2],
  ["F", "HP001", 5], ["F", "HP003", 4], ["F", "HP005", 1],
  ["G", "HP001", 3], ["G", "HP002", 2], ["G", "HP003", 4], ["G", "HP005", 2],
  ["I", "HP001", 4], ["I", "HP003", 5]
].map(([user_id, product_id, rating]) => ({ user_id, product_id, rating }));
const PRODUCTS = ["HP001", "HP002", "HP003", "HP004", "HP005"];
const PARAMS = { minCommon: 3, k: 10 };

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${String(passed).padStart(2, "0")}: ${name}`);
}
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// ---------------- Giá trị tính tay (viết dưới dạng biểu thức số học) ----------------
// sim(A,B) = 5 / (√(14/3)·√6); sim(A,C) = 3 / (√(14/3)·√2); sim(A,G) = 2 / (√(14/3)·√2)
const HAND = {
  simAB: 5 / (Math.sqrt(14 / 3) * Math.sqrt(6)),
  simAC: 3 / (Math.sqrt(14 / 3) * Math.sqrt(2)),
  simAD: (-14 / 3) / (Math.sqrt(14 / 3) * Math.sqrt(14 / 3)),
  simAF: (19 / 3) / (Math.sqrt(14 / 3) * Math.sqrt(26 / 3)),
  simAG: 2 / (Math.sqrt(14 / 3) * Math.sqrt(2))
};
// p̂(A,HP002), k = 10: láng giềng C, B, G
HAND.predA_HP002_k10 = 11 / 3 +
  (HAND.simAB * (5 - 3.5) + HAND.simAC * (4 - 4) + HAND.simAG * (2 - 2.75)) /
  (HAND.simAB + HAND.simAC + HAND.simAG);
// p̂(A,HP002), k = 2: láng giềng C, B
HAND.predA_HP002_k2 = 11 / 3 + (HAND.simAB * 1.5 + HAND.simAC * 0) / (HAND.simAB + HAND.simAC);

// ---------------- Giá trị đọc từ công thức Excel (UBCF_Doi_Chieu.xlsx, sau khi Excel tính) ----------------
const EXCEL = {
  simAB: 0.9449111825230682, simAC: 0.9819805060619659, simAD: -1.0000000000000002,
  simAF: 0.9958705948858225, simAG: 0.6546536707079772,
  predA_HP002_k10: 4.025512393478656
};

// =============================== UBCF ===============================
test("Ma trận: ô chưa đánh giá là null, không phải 0; trung bình bỏ qua ô trống", () => {
  const m = buildRatingMatrix(validateRatings(TRAIN));
  assert.equal(getRating(m, "A", "HP002"), null);
  assert.equal(getRating(m, "A", "HP004"), null);
  assert.equal(getRating(m, "A", "HP001"), 5);
  close(userMean(m, "A"), 11 / 3);       // (5+4+2)/3, không phải /5
  assert.equal(userMean(m, "H"), null);   // người dùng mới
});

test("Pearson từng bước cặp A–B khớp tính tay và Excel", () => {
  const m = buildRatingMatrix(validateRatings(TRAIN));
  const d = pearsonDetail(m, "A", "B", 3);
  assert.deepEqual(d.common_items, ["HP001", "HP003", "HP005"]);
  close(d.mean_u_common, 11 / 3);
  close(d.mean_v_common, 3);
  close(d.numerator, 5);
  close(d.sum_sq_u, 14 / 3);
  close(d.sum_sq_v, 6);
  close(d.denominator, Math.sqrt(28));
  close(d.similarity, HAND.simAB);
  close(d.similarity, EXCEL.simAB, 1e-12);
});

test("Pearson các cặp A–C, A–D, A–F, A–G khớp tính tay và Excel; A–E, A–I thiếu SP chung", () => {
  const m = buildRatingMatrix(validateRatings(TRAIN));
  for (const v of ["C", "D", "F", "G"]) {
    const s = pearsonDetail(m, "A", v, 3).similarity;
    close(s, HAND["simA" + v]);
    close(s, EXCEL["simA" + v], 1e-12);
  }
  assert.equal(pearsonDetail(m, "A", "E", 3).exclude_reason, "INSUFFICIENT_OVERLAP");
  assert.equal(pearsonDetail(m, "A", "E", 3).common_count, 1);
  assert.equal(pearsonDetail(m, "A", "I", 3).common_count, 2);
  assert.equal(pearsonDetail(m, "A", "I", 3).similarity, null);
});

test("Đủ dữ liệu: dự đoán A–HP002 (m = 3, k = 10) = 4,025512 qua C, B, G; HP004 NO_NEIGHBOR", () => {
  const r = recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS, includeDetails: true });
  assert.equal(r.status, STATUS.OK);
  assert.equal(r.recommendations.length, 1);
  const top = r.recommendations[0];
  assert.equal(top.product_id, "HP002");
  assert.equal(top.rating_type, "PREDICTED");
  assert.equal(top.rank, 1);
  assert.deepEqual(top.neighbors.map(n => n.user_id), ["C", "B", "G"]);
  close(top.details.raw_prediction, HAND.predA_HP002_k10);
  close(top.details.raw_prediction, EXCEL.predA_HP002_k10, 1e-12);
  assert.equal(top.predicted_rating, Number(HAND.predA_HP002_k10.toFixed(6)));
  assert.deepEqual(r.unpredicted, [{ product_id: "HP004", status: "NO_NEIGHBOR" }]);
  // D (sim âm) và E, I (thiếu SP chung) bị loại; F hợp lệ nhưng chưa đánh giá HP002/HP004
  assert.deepEqual(r.neighbor_summary, {
    users_checked: 7, valid_neighbors: 4, excluded_insufficient_overlap: 2,
    excluded_undefined_similarity: 0, excluded_non_positive_similarity: 1
  });
  // Không ghi điểm dự đoán vào rating thật: dữ liệu đầu vào không bị thay đổi
  assert.equal(TRAIN.some(x => x.user_id === "A" && x.product_id === "HP002"), false);
});

test("Giới hạn k: k = 2 chỉ dùng C, B → 4,402238 (đối chiếu bản minh họa K = 2 trước đây)", () => {
  const r = recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: { minCommon: 3, k: 2 } });
  assert.deepEqual(r.recommendations[0].neighbors.map(n => n.user_id), ["C", "B"]);
  assert.equal(r.recommendations[0].predicted_rating, Number(HAND.predA_HP002_k2.toFixed(6)));
});

test("Người dùng mới (H chưa có rating) → NEW_USER, không có điểm", () => {
  const r = recommendUserBased({ userId: "H", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS });
  assert.equal(r.status, STATUS.NEW_USER);
  assert.equal(r.recommendations.length, 0);
  assert.equal(r.user_mean, null);
});

test("Ít đánh giá chung (I chỉ có 2 rating, m = 3) → INSUFFICIENT_OVERLAP", () => {
  const r = recommendUserBased({ userId: "I", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS });
  assert.equal(r.status, STATUS.INSUFFICIENT_OVERLAP);
  assert.equal(r.neighbor_summary.valid_neighbors, 0);
  assert.equal(r.recommendations.length, 0);
});

test("Không có người dùng tương đồng (E: chỉ D đủ 3 SP chung nhưng sim = 0) → NO_SIMILAR_USER", () => {
  const m = buildRatingMatrix(validateRatings(TRAIN));
  const d = pearsonDetail(m, "E", "D", 3);
  assert.equal(d.common_count, 3);
  close(d.similarity, 0);
  const r = recommendUserBased({ userId: "E", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS });
  assert.equal(r.status, STATUS.NO_SIMILAR_USER);
  assert.equal(r.neighbor_summary.excluded_non_positive_similarity, 1);
});

test("Pearson không xác định (mẫu số = 0) bị loại, không gán sim = 0", () => {
  const data = [...TRAIN, ...["HP001", "HP003", "HP005"].map(p => ({ user_id: "Z", product_id: p, rating: 3 }))];
  const m = buildRatingMatrix(validateRatings(data));
  const d = pearsonDetail(m, "A", "Z", 3);
  assert.equal(d.exclude_reason, "UNDEFINED_SIMILARITY");
  assert.equal(d.similarity, null);
});

test("Không dự đoán được sản phẩm nào (ứng viên chỉ có HP004) → NO_PREDICTION", () => {
  const r = recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: ["HP004"], params: PARAMS });
  assert.equal(r.status, STATUS.NO_PREDICTION);
  assert.deepEqual(r.unpredicted, [{ product_id: "HP004", status: "NO_NEIGHBOR" }]);
  assert.equal(r.recommendations.length, 0);
});

test("Không còn sản phẩm ứng viên (A đã đánh giá hết) → NO_CANDIDATES", () => {
  const r = recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: ["HP001", "HP003", "HP005"], params: PARAMS });
  assert.equal(r.status, STATUS.NO_CANDIDATES);
});

test("Điểm dự đoán thô vượt 5 được giới hạn về [1; 5]", () => {
  const data = [
    { user_id: "X", product_id: "P1", rating: 5 }, { user_id: "X", product_id: "P2", rating: 5 }, { user_id: "X", product_id: "P3", rating: 4 },
    { user_id: "Y", product_id: "P1", rating: 5 }, { user_id: "Y", product_id: "P2", rating: 5 }, { user_id: "Y", product_id: "P3", rating: 1 },
    { user_id: "Y", product_id: "P4", rating: 5 }
  ];
  const r = recommendUserBased({ userId: "X", trainRatings: data, candidateProductIds: ["P4"], params: PARAMS, includeDetails: true });
  close(r.recommendations[0].details.raw_prediction, 14 / 3 + 1);
  assert.equal(r.recommendations[0].predicted_rating, 5);
});

test("Dữ liệu rating không hợp lệ bị từ chối (0, 5.5, 6, null, rỗng, chữ, trùng cặp, thiếu mã)", () => {
  const bad = [
    { user_id: "A", product_id: "HP002", rating: 0 },
    { user_id: "A", product_id: "HP002", rating: 5.5 },
    { user_id: "A", product_id: "HP002", rating: 6 },
    { user_id: "A", product_id: "HP002", rating: null },
    { user_id: "A", product_id: "HP002", rating: "" },
    { user_id: "A", product_id: "HP002", rating: "abc" },
    { user_id: "", product_id: "HP002", rating: 4 },
    { user_id: "A", product_id: null, rating: 4 }
  ];
  for (const row of bad) {
    assert.throws(() => recommendUserBased({ userId: "A", trainRatings: [...TRAIN, row], candidateProductIds: PRODUCTS }), Error);
  }
  assert.throws(() => recommendUserBased({ userId: "A", trainRatings: [...TRAIN, TRAIN[0]], candidateProductIds: PRODUCTS }), /Duplicate/);
  assert.throws(() => recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: { minCommon: 1, k: 10 } }), /minCommon/);
  // 5.0 đọc từ Excel là số nguyên hợp lệ
  assert.doesNotThrow(() => validateRatings([{ user_id: "U001", product_id: "HP105", rating: 5.0 }]));
});

test("Ánh xạ tên trường khác, giữ nguyên mã gốc", () => {
  const rows = [{ ma_nguoi_dung: "U001", ma_sp: "HP105", diem: 5 }];
  const mapped = ubcf.mapRatingFields(rows, { user_id: "ma_nguoi_dung", product_id: "ma_sp", rating: "diem" });
  assert.deepEqual(mapped, [{ user_id: "U001", product_id: "HP105", rating: 5 }]);
});

// =============================== Đánh giá ===============================
test("Precision@5 luôn chia 5 khi trả dưới 5 sản phẩm; Recall@5 chia tổng SP phù hợp", () => {
  const relevant = new Set(["HP002", "HP010"]);
  close(ev.precisionAtK(["HP002"], relevant, 5), 1 / 5);
  close(ev.recallAtK(["HP002"], relevant, 5), 1 / 2);
  close(ev.precisionAtK(["HP002", "HP010", "HP011", "HP012", "HP013", "HP014"], relevant, 5), 2 / 5);
  close(ev.precisionAtK([], relevant, 5), 0);
});

test("Không có SP phù hợp trong tập kiểm tra → Recall = null, không chia cho 0", () => {
  assert.equal(ev.recallAtK(["HP002"], new Set(), 5), null);
  const test = [{ user_id: "A", product_id: "HP002", rating: 3 }];   // 3 < ngưỡng 4
  const u = ev.evaluateUser({ userId: "A", result: ["HP002"], testRatings: test });
  assert.equal(u.recall, null);
  assert.equal(u.precision, 0);
});

test("Tổng hợp nhiều người dùng: loại recall null khỏi trung bình và báo số người bị loại", () => {
  const s = ev.summarizeEvaluation([
    { user_id: "u1", status: "OK", fallback_used: null, returned_count: 5, relevant_count: 2, hits: 1, precision: 0.2, recall: 0.5 },
    { user_id: "u2", status: "OK", fallback_used: null, returned_count: 3, relevant_count: 1, hits: 1, precision: 0.2, recall: 1 },
    { user_id: "u3", status: "NEW_USER", fallback_used: null, returned_count: 0, relevant_count: 0, hits: 0, precision: 0, recall: null }
  ], 5);
  close(s.precision_at_k, 0.4 / 3);
  close(s.recall_at_k, 0.75);
  assert.equal(s.users_in_recall, 2);
  assert.equal(s.users_excluded_from_recall, 1);
  assert.equal(s.users_without_results, 1);
  assert.equal(s.users_with_full_k, 1);
  assert.deepEqual(s.status_counts, { OK: 2, NEW_USER: 1 });
});

test("Tách train/test: module chỉ nhận train; test chỉ dùng để chấm sau khi có gợi ý", () => {
  const TEST = [{ user_id: "A", product_id: "HP002", rating: 5 }, { user_id: "A", product_id: "HP004", rating: 4 }];
  assert.deepEqual(ev.findSplitOverlap(TRAIN, TEST), []);
  const before = recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS });
  const { summary, perUser } = ev.evaluateMethod({
    userIds: ["A"],
    recommendFn: uid => recommendUserBased({ userId: uid, trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS }),
    testRatings: TEST
  });
  assert.deepEqual(perUser[0].hits, 1);            // HP002 đúng; HP004 không dự đoán được
  close(perUser[0].precision, 1 / 5);
  close(perUser[0].recall, 1 / 2);
  assert.equal(summary.users_evaluated, 1);
  // Gợi ý không đổi sau khi đánh giá (test không chảy ngược vào module)
  const after = recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS });
  assert.deepEqual(after, before);
});

test("Đo thời gian: trả về ms, có lặp và warmup", () => {
  const t = ev.measureTime(() => recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS }), { repeat: 5, warmup: 1 });
  assert.equal(t.runs_ms.length, 5);
  assert.ok(t.runs_ms.every(x => typeof x === "number" && x >= 0));
  assert.ok(t.min_ms <= t.median_ms && t.median_ms <= t.max_ms);
  assert.equal(t.result.status, "OK");
});

// ---------------- Bảng đối chiếu JS – Excel – tính tay ----------------
const m = buildRatingMatrix(validateRatings(TRAIN));
const js = {
  simAB: pearsonDetail(m, "A", "B", 3).similarity,
  simAC: pearsonDetail(m, "A", "C", 3).similarity,
  simAD: pearsonDetail(m, "A", "D", 3).similarity,
  simAF: pearsonDetail(m, "A", "F", 3).similarity,
  simAG: pearsonDetail(m, "A", "G", 3).similarity,
  predA_HP002_k10: recommendUserBased({ userId: "A", trainRatings: TRAIN, candidateProductIds: PRODUCTS, params: PARAMS, includeDetails: true })
    .recommendations[0].details.raw_prediction
};
console.log("\nĐối chiếu (làm tròn 6 chữ số thập phân):");
console.log("Đại lượng           JavaScript   Excel        Tính tay     Khớp");
for (const key of Object.keys(js)) {
  const a = js[key].toFixed(6), b = EXCEL[key].toFixed(6), c = HAND[key].toFixed(6);
  console.log(`${key.padEnd(18)}  ${a.padStart(9)}  ${b.padStart(9)}  ${c.padStart(9)}    ${a === b && b === c ? "Có" : "KHÔNG"}`);
  assert.ok(a === b && b === c);
}
if (process.argv.includes("--json")) {
  // Giá trị dán vào cột JavaScript của sheet 7_DoiChieu
  const run = (userId, candidateProductIds, data = TRAIN) =>
    recommendUserBased({ userId, trainRatings: data, candidateProductIds, params: PARAMS, includeDetails: true });
  const clipData = [["X", "P1", 5], ["X", "P2", 5], ["X", "P3", 4], ["Y", "P1", 5], ["Y", "P2", 5], ["Y", "P3", 1], ["Y", "P4", 5]]
    .map(([user_id, product_id, rating]) => ({ user_id, product_id, rating }));
  const clipRec = run("X", ["P4"], clipData).recommendations[0];
  const a = run("A", PRODUCTS);
  console.log(JSON.stringify({
    ...js,
    clipRaw: clipRec.details.raw_prediction,
    clip: clipRec.predicted_rating,
    stA: a.status,
    stA_HP004: a.unpredicted.find(x => x.product_id === "HP004").status,
    stH: run("H", PRODUCTS).status,
    stI: run("I", PRODUCTS).status,
    stE: run("E", PRODUCTS).status,
    stNP: run("A", ["HP004"]).status,
    stNC: run("A", ["HP001", "HP003", "HP005"]).status
  }));
}
console.log(`\nTất cả ${passed} nhóm kiểm thử đều đạt.`);
