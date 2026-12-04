import test from 'node:test';
import assert from 'node:assert/strict';
import { rankRecommendations } from '../src/recommendation/ranker.js';

const ids = (result) => result.map((item) => item.product_id);

test('loại sản phẩm đã đánh giá và sắp xếp điểm giảm dần', () => {
  const result = rankRecommendations({
    scores: [
      { product_id: 'HP001', score: 0.4 },
      { product_id: 'HP002', score: 0.9 },
      { product_id: 'HP003', score: 0.7 },
    ],
    excludedProductIds: ['HP002'],
  });
  assert.deepEqual(ids(result), ['HP003', 'HP001']);
  assert.deepEqual(result.map((item) => item.rank), [1, 2]);
});

test('sản phẩm trùng chỉ xuất hiện một lần, giữ lần có điểm cao nhất', () => {
  const result = rankRecommendations({
    scores: [
      { product_id: 'HP005', score: 0.3 },
      { product_id: 'HP005', score: 0.8 },
      { product_id: 'HP006', score: 0.5 },
    ],
  });
  assert.deepEqual(ids(result), ['HP005', 'HP006']);
  assert.equal(result[0].score, 0.8);
});

test('hai sản phẩm bằng điểm thì mã nhỏ hơn đứng trước, kết quả luôn giống nhau', () => {
  const scores = [
    { product_id: 'HP009', score: 0.6 },
    { product_id: 'HP004', score: 0.6 },
    { product_id: 'HP007', score: 0.6 },
  ];
  const first = rankRecommendations({ scores });
  const second = rankRecommendations({ scores: [...scores].reverse() });
  assert.deepEqual(ids(first), ['HP004', 'HP007', 'HP009']);
  assert.deepEqual(ids(second), ids(first));
});

test('lấy tối đa 5 sản phẩm', () => {
  const scores = Array.from({ length: 8 }, (_, i) => ({ product_id: `HP00${i + 1}`, score: i / 10 }));
  const result = rankRecommendations({ scores });
  assert.equal(result.length, 5);
  assert.deepEqual(ids(result), ['HP008', 'HP007', 'HP006', 'HP005', 'HP004']);
});

test('ít hơn 5 kết quả hợp lệ thì không lặp lại sản phẩm để đủ 5', () => {
  const result = rankRecommendations({
    scores: [{ product_id: 'HP001', score: 0.5 }, { product_id: 'HP002', score: 0.4 }],
  });
  assert.deepEqual(ids(result), ['HP001', 'HP002']);
});

test('bỏ sản phẩm thiếu điểm, không coi điểm thiếu là 0', () => {
  const result = rankRecommendations({
    scores: [
      { product_id: 'HP001', score: null },
      { product_id: 'HP002', score: 0 },
      { product_id: 'HP003' },
      { product_id: 'HP004', score: Number.NaN },
      { product_id: '', score: 0.9 },
    ],
  });
  assert.deepEqual(ids(result), ['HP002']);
});

test('không có sản phẩm hợp lệ thì trả danh sách rỗng', () => {
  assert.deepEqual(rankRecommendations({ scores: [] }), []);
  assert.deepEqual(rankRecommendations({
    scores: [{ product_id: 'HP001', score: 0.9 }], excludedProductIds: ['HP001'],
  }), []);
});

test('giữ thông tin giải thích đi kèm và không làm thay đổi dữ liệu đầu vào', () => {
  const scores = [{ product_id: 'HP001', score: 0.9, evidence: { wear_type: 'Over-ear' } }];
  const result = rankRecommendations({ scores });
  assert.deepEqual(result[0].evidence, { wear_type: 'Over-ear' });
  assert.equal('rank' in scores[0], false);
});

test('báo lỗi khi đầu vào sai định dạng', () => {
  assert.throws(() => rankRecommendations({ scores: 'HP001' }), TypeError);
  assert.throws(() => rankRecommendations({ scores: [], limit: -1 }), TypeError);
  assert.throws(() => rankRecommendations({ scores: [], limit: 2.5 }), TypeError);
});
