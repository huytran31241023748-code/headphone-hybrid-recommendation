// Test-only synthetic records. Never import these as the research dataset.
export function product(overrides = {}) {
  return {
    product_id: 'HP001', name: 'Tai nghe kiểm thử', brand: 'Test', price_vnd: 1000000,
    wear_type: 'Over-ear', connection: 'Both', anc: 1, battery_hours: null,
    water_resistance: null, microphone: 'Có', color: 'Đen', image_url: null,
    description: 'Dữ liệu kiểm thử tự tạo.', source_url: null, checked_date: null,
    data_origin: 'simulated', ...overrides,
  };
}
