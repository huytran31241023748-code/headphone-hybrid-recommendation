// DỮ LIỆU MẪU cho giao diện gợi ý trong lúc chờ API gợi ý hoàn chỉnh.
// Cấu trúc giống phản hồi dự kiến của GET /api/recommendations: data = { status, items }.
// Không phải kết quả thuật toán; chỉ truy cập khi người dùng chủ động mở demo=1.
import { ApiError } from './api-client.js';

const sampleProducts = [
  { product_id: 'HP004', name: 'Soundcore Q20i', brand: 'Anker', image_url: null, price_vnd: 290000, wear_type: 'Over-ear', connection: 'Both', anc: 1, data_origin: 'simulated' },
  { product_id: 'HP001', name: 'Samsung Galaxy Buds FE', brand: 'Samsung', image_url: null, price_vnd: 190000, wear_type: 'In-ear', connection: 'Bluetooth', anc: 1, data_origin: 'simulated' },
  { product_id: 'HP006', name: 'JBL Live 670NC', brand: 'JBL', image_url: null, price_vnd: 500000, wear_type: 'On-ear', connection: 'Both', anc: 1, data_origin: 'simulated' },
  { product_id: 'HP007', name: 'Samsung Galaxy Buds2 Pro', brand: 'Samsung', image_url: null, price_vnd: 1200000, wear_type: 'In-ear', connection: 'Bluetooth', anc: 1, data_origin: 'simulated' },
  { product_id: 'HP003', name: 'HyperX Cloud III', brand: 'HyperX', image_url: null, price_vnd: 790000, wear_type: 'Over-ear', connection: 'Wired', anc: 0, data_origin: 'simulated' },
];

// Câu lý do mẫu theo đúng cách reason-builder.js ghép câu; không có câu nào về giá.
const sampleReasons = [
  'Kiểu Over-ear, kết nối Bluetooth và có dây, có chống ồn, giống các mẫu bạn đã chấm từ 4 sao',
  'Kiểu In-ear, có chống ồn, giống các mẫu bạn đã chấm từ 4 sao',
  'Gợi ý dựa trên đánh giá của những người dùng có mức độ tương đồng với bạn',
  'Kiểu In-ear, kết nối Bluetooth, giống các mẫu bạn đã chấm từ 4 sao',
  'Kiểu Over-ear, giống các mẫu bạn đã chấm từ 4 sao',
];

// Câu lý do cho danh sách dự phòng đang là câu mẫu, chờ Huy chốt quy tắc dự phòng.
const FALLBACK_REASON = 'Gợi ý chung khi chưa đủ dữ liệu cá nhân hóa';

function withRank(products, reasons) {
  return products.map((product, index) => ({ ...product, reason: reasons[index], rank: index + 1 }));
}

// Các tình huống mẫu, chọn bằng tham số ?mau=... trên đường dẫn trang.
const scenarios = {
  'co-goi-y': () => ({ status: 'personalized', items: withRank(sampleProducts, sampleReasons) }),
  'it-ket-qua': () => ({ status: 'personalized', items: withRank(sampleProducts.slice(0, 2), sampleReasons) }),
  'du-phong': () => ({ status: 'fallback', items: withRank(sampleProducts, sampleProducts.map(() => FALLBACK_REASON)) }),
  'chua-du-lich-su': () => ({ status: 'insufficient_history', items: [] }),
  'chua-dang-nhap': () => { throw new ApiError(401, 'AUTH_REQUIRED', 'Vui lòng đăng nhập để sử dụng chức năng này.'); },
  loi: () => { throw new ApiError(500, 'INTERNAL_ERROR', 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.'); },
  'dang-tai': () => new Promise(() => {}),
};

export const sampleScenarioNames = Object.keys(scenarios);

export async function getSampleRecommendations(scenario = 'co-goi-y') {
  const build = scenarios[scenario] ?? scenarios['co-goi-y'];
  await new Promise((resolve) => setTimeout(resolve, 600));
  return build();
}
