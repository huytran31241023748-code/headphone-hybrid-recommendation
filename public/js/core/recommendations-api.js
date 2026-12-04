// Phần lấy dữ liệu gợi ý, tách riêng khỏi phần hiển thị.
import { apiRequest } from './api-client.js';
import { getSampleRecommendations } from './recommendations-sample.js';

// true: đang dùng dữ liệu mẫu vì API gợi ý chưa hoàn chỉnh.
// Giai đoạn 3: đổi thành false để gọi API thật, không cần sửa phần hiển thị.
export const USE_SAMPLE_DATA = true;

// Trả về { status, items }. Lỗi mạng, lỗi máy chủ hoặc chưa đăng nhập được ném ra thành ApiError.
// Giao diện không gửi user_id, tên thuật toán hay trọng số; tài khoản lấy từ phiên đăng nhập.
export async function fetchRecommendations({ sampleScenario } = {}) {
  if (USE_SAMPLE_DATA) return getSampleRecommendations(sampleScenario);
  return (await apiRequest('/recommendations')).data;
}
