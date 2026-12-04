// Điều khiển trang "Gợi ý dành cho bạn": lấy dữ liệu rồi chọn trạng thái hiển thị.
// Website dùng Hybrid mặc định; trang không có bộ chọn thuật toán hay trọng số.
import { mountHeader } from '../components/site-header.js';
import { fetchRecommendations } from '../core/recommendations-api.js';
import {
  renderLoading, renderGuest, renderError, renderRecommendations,
} from '../components/recommendation-list.js';

mountHeader('recommendations');

const container = document.querySelector('#recommendation-results');
const eyebrow = document.querySelector('#recommendations-eyebrow');
const title = document.querySelector('#recommendations-title');
const subtitle = document.querySelector('#recommendations-subtitle');
const sampleLabel = document.querySelector('#sample-data-label');
const fallbackLabel = document.querySelector('#fallback-label');
const sampleScenario = new URLSearchParams(window.location.search).get('mau') ?? undefined;
const demo = new URLSearchParams(window.location.search).get('demo') === '1';

sampleLabel.hidden = !demo;
sampleLabel.textContent = 'Dữ liệu minh họa · Không phải kết quả thuật toán hoặc lịch sử của bạn';

function setHeading(status) {
  // Nhãn "Danh sách dự phòng" theo mục 3.6.4 và 3.6.5. Tiêu đề giữ trung tính,
  // chưa ghi "được đánh giá cao" vì quy tắc xếp danh sách dự phòng chưa được chốt (mục 2.5.4).
  fallbackLabel.hidden = status !== 'fallback';
  if (status === 'fallback') {
    eyebrow.textContent = 'CHƯA ĐỦ DỮ LIỆU CÁ NHÂN HÓA';
    title.textContent = 'Sản phẩm gợi ý chung';
    subtitle.textContent = 'Danh sách tạm thời trong lúc hệ thống chưa đủ dữ liệu về sở thích của bạn.';
  } else {
    eyebrow.textContent = 'DÀNH RIÊNG CHO BẠN';
    title.textContent = 'Gợi ý dành cho bạn';
    subtitle.textContent = 'Dựa trên những sản phẩm bạn đã đánh giá.';
  }
}

async function loadRecommendations() {
  setHeading();
  renderLoading(container);
  try {
    const data = await fetchRecommendations({ demo, sampleScenario });
    setHeading(data.status);
    renderRecommendations(container, data, { demo });
  } catch (error) {
    if (error.status === 401) return renderGuest(container);
    renderError(container, error.message, loadRecommendations);
  }
}

// Mỗi lần mở trang đều lấy gợi ý mới, nên sau khi lưu đánh giá chỉ cần mở lại trang này.
// Trường hợp quay lại bằng nút Back của trình duyệt cũng tải lại.
window.addEventListener('pageshow', (event) => { if (event.persisted) loadRecommendations(); });

loadRecommendations();
