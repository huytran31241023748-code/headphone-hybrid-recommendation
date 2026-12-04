import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReason } from '../src/recommendation/reason-builder.js';

const product = { product_id: 'HP001', wear_type: 'Over-ear', connection: 'Bluetooth', anc: 1 };

test('CBF: ghép lý do từ các thuộc tính trùng khớp, lấy giá trị từ sản phẩm', () => {
  const reason = buildReason({ product, method: 'cbf', evidence: { matched_features: ['wear_type', 'connection', 'anc'] } });
  assert.equal(reason, 'Kiểu Over-ear, kết nối Bluetooth, có chống ồn, giống các mẫu bạn đã chấm từ 4 sao');
});

test('CBF: không viết lý do về giá, kể cả khi thông tin có nhắc tới giá', () => {
  const reason = buildReason({ product, method: 'cbf', evidence: { matched_features: ['price'] } });
  assert.equal(reason, null);
});

test('CBF: chưa có danh sách thuộc tính thì dùng nguyên câu lý do thuật toán tạo sẵn', () => {
  const cbfReason = 'Phù hợp với hồ sơ sở thích ở Kiểu đeo: Over-ear; Kết nối: Bluetooth; Chống ồn chủ động (ANC).';
  assert.equal(buildReason({ product, method: 'cbf', evidence: { reason: cbfReason } }), cbfReason);
  assert.equal(buildReason({ product, method: 'cbf', evidence: { reason: '   ' } }), null);
});

test('CBF: sản phẩm không chống ồn thì không ghi "có chống ồn"', () => {
  const reason = buildReason({ product: { ...product, anc: 0 }, method: 'cbf', evidence: { matched_features: ['anc'] } });
  assert.equal(reason, null);
});

test('UBCF: có người dùng tương đồng thì dùng câu theo người dùng tương đồng', () => {
  assert.equal(
    buildReason({ product, method: 'ubcf', evidence: { neighbor_count: 3 } }),
    'Gợi ý dựa trên đánh giá của những người dùng có mức độ tương đồng với bạn',
  );
  assert.equal(buildReason({ product, method: 'ubcf', evidence: { neighbor_count: 0 } }), null);
});

test('Hybrid: ưu tiên lý do theo thuộc tính, không có thì dùng lý do UBCF', () => {
  assert.match(buildReason({ product, method: 'hybrid', evidence: { matched_features: ['wear_type'], neighbor_count: 2 } }), /^Kiểu Over-ear/);
  assert.equal(
    buildReason({ product, method: 'hybrid', evidence: { neighbor_count: 2 } }),
    'Gợi ý dựa trên đánh giá của những người dùng có mức độ tương đồng với bạn',
  );
});

test('không có thông tin giải thích thì trả null, không tự viết lý do', () => {
  assert.equal(buildReason({ product, method: 'cbf', evidence: {} }), null);
  assert.equal(buildReason({ product, method: 'hybrid' }), null);
  assert.equal(buildReason({ product, method: 'khac', evidence: { neighbor_count: 5 } }), null);
  assert.equal(buildReason(), null);
});

test('không có câu nào nhắc tới mua hàng hoặc giá', () => {
  const reasons = [
    buildReason({ product, method: 'cbf', evidence: { matched_features: ['wear_type', 'connection', 'anc'] } }),
    buildReason({ product, method: 'ubcf', evidence: { neighbor_count: 1 } }),
    buildReason({ method: 'fallback' }),
  ];
  for (const reason of reasons) assert.doesNotMatch(reason, /mua|mức giá|giá bán/i);
});


test('UBCF: số láng giềng không chứng minh sản phẩm được chấm điểm cao', () => {
  const reason = buildReason({ product, method: 'ubcf', evidence: { neighbor_count: 3, predicted_rating: 1.5 } });
  assert.match(reason, /tương đồng/);
  assert.doesNotMatch(reason, /chấm điểm cao/);
});
