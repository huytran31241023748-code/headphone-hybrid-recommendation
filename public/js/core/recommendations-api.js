// Phần lấy dữ liệu gợi ý, tách riêng khỏi phần hiển thị.
import { apiRequest } from './api-client.js';

// Trả về { status, items }. Lỗi mạng, lỗi máy chủ hoặc chưa đăng nhập được ném ra thành ApiError.
// Giao diện không gửi user_id, tên thuật toán hay trọng số; tài khoản lấy từ phiên đăng nhập.
export async function fetchRecommendations({ demo = false, sampleScenario } = {}) {
  if (demo) return (await import('./recommendations-sample.js')).getSampleRecommendations(sampleScenario);
  const { data } = await apiRequest('/recommendations');
  if (!data || !['personalized', 'fallback', 'insufficient_history'].includes(data.status) || !Array.isArray(data.items)) {
    throw new TypeError('Phản hồi gợi ý không hợp lệ.');
  }
  return data;
}
