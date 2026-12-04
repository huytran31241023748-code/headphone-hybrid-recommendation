// Lọc, xếp hạng và lấy Top-N từ danh sách điểm do bộ điều phối Hybrid truyền vào.
// Module chỉ dùng dữ liệu được truyền vào, không đọc SQLite, session hay giao diện.

// Quy tắc khi hai sản phẩm bằng điểm: mã sản phẩm nhỏ hơn đứng trước (HP001 trước HP002).
// Đang chờ Huy xác nhận; nếu đổi quy tắc thì chỉ sửa hàm này.
function compareTie(a, b) {
  if (a.product_id < b.product_id) return -1;
  if (a.product_id > b.product_id) return 1;
  return 0;
}

// Sản phẩm chỉ được xếp hạng khi có mã hợp lệ và có điểm là số.
// Điểm null nghĩa là thuật toán không tạo được điểm, không đổi thành 0.
function hasValidScore(item) {
  return Boolean(item)
    && typeof item.product_id === 'string'
    && item.product_id.trim() !== ''
    && typeof item.score === 'number'
    && Number.isFinite(item.score);
}

export function rankRecommendations({ scores, excludedProductIds = [], limit = 5 } = {}) {
  if (!Array.isArray(scores)) throw new TypeError('scores phải là một danh sách.');
  if (!Number.isInteger(limit) || limit < 0) throw new TypeError('limit phải là số nguyên không âm.');

  // Bước 1: danh sách sản phẩm người dùng đã đánh giá, dùng để loại ra.
  const excluded = new Set(excludedProductIds);

  // Bước 2: bỏ sản phẩm thiếu điểm, sản phẩm đã đánh giá và sản phẩm trùng.
  // Nếu một sản phẩm xuất hiện nhiều lần thì giữ lần có điểm cao nhất.
  const bestByProduct = new Map();
  for (const item of scores) {
    if (!hasValidScore(item)) continue;
    if (excluded.has(item.product_id)) continue;
    const current = bestByProduct.get(item.product_id);
    if (!current || item.score > current.score) bestByProduct.set(item.product_id, item);
  }

  // Bước 3: sắp xếp điểm giảm dần; bằng điểm thì dùng quy tắc phụ.
  const sorted = [...bestByProduct.values()].sort((a, b) => (b.score - a.score) || compareTie(a, b));

  // Bước 4: lấy tối đa limit sản phẩm, không lặp lại sản phẩm để đủ số lượng.
  return sorted.slice(0, limit).map((item, index) => ({ ...item, rank: index + 1 }));
}