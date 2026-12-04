// Tạo câu lý do gợi ý ngắn từ thông tin mà thuật toán thật sự trả về (evidence).
// Không có thông tin phù hợp thì trả null, không tự viết lý do.
// Không nhắc tới lịch sử mua hàng vì hệ thống chỉ có dữ liệu đánh giá 1-5 sao.
// Không viết lý do về giá: giá chỉ là một chiều đã chuẩn hóa trong vector CBF,
// không suy ra được người dùng thích mức giá nào (theo ghi chú trong cbf.js của Kim Anh).
//
// Các dạng evidence được nhận:
//   { matched_features: ['wear_type', 'connection', 'anc'] }
//       thuộc tính sản phẩm khớp hồ sơ sở thích (đề xuất Kim Anh trả thêm để ghép câu ngắn);
//   { reason: '...' }
//       câu lý do do thuật toán tạo sẵn, ví dụ trường reason trong kết quả CBF hiện tại;
//   { neighbor_count: 4 }
//       số người dùng tương đồng tham gia dự đoán (UBCF, chờ Vũ Huy xác nhận).

import { recommendationConfig } from '../config/recommendation.js';

const CONNECTION_TEXT = { Bluetooth: 'Bluetooth', Wired: 'có dây', Both: 'Bluetooth và có dây' };

// Đổi từng thuộc tính trùng khớp thành cụm từ dễ đọc, lấy giá trị từ chính sản phẩm.
function featureText(feature, product) {
  if (feature === 'wear_type' && product.wear_type) return `Kiểu ${product.wear_type}`;
  if (feature === 'connection' && CONNECTION_TEXT[product.connection]) return `kết nối ${CONNECTION_TEXT[product.connection]}`;
  if (feature === 'anc' && product.anc === 1) return 'có chống ồn';
  return null;
}

function contentBasedReason(product, evidence) {
  const features = Array.isArray(evidence.matched_features) ? evidence.matched_features : [];
  const parts = features.map((feature) => featureText(feature, product)).filter(Boolean);
  if (parts.length) {
    const sentence = parts.join(', ');
    const threshold = recommendationConfig.positiveRatingThreshold;
    return `${sentence[0].toUpperCase()}${sentence.slice(1)}, giống các mẫu bạn đã chấm từ ${threshold} sao`;
  }
  // Chưa có danh sách thuộc tính thì dùng nguyên câu lý do thuật toán đã tạo.
  if (typeof evidence.reason === 'string' && evidence.reason.trim()) return evidence.reason.trim();
  return null;
}

function collaborativeReason(evidence) {
  if (!Number.isInteger(evidence.neighbor_count) || evidence.neighbor_count < 1) return null;
  return 'Gợi ý dựa trên đánh giá của những người dùng có mức độ tương đồng với bạn';
}

export function buildReason({ product, evidence, method } = {}) {
  // Câu cho danh sách dự phòng đang là câu tạm, chờ Huy chốt quy tắc xếp danh sách dự phòng.
  if (method === 'fallback') return 'Gợi ý chung khi chưa đủ dữ liệu cá nhân hóa';
  if (!product || !evidence) return null;

  if (method === 'cbf') return contentBasedReason(product, evidence);
  if (method === 'ubcf') return collaborativeReason(evidence);
  // Hybrid: ưu tiên lý do theo thuộc tính vì cụ thể hơn; không có thì dùng lý do theo người dùng tương đồng.
  if (method === 'hybrid') return contentBasedReason(product, evidence) ?? collaborativeReason(evidence);
  return null;
}
