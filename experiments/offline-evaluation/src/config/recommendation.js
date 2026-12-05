// Cấu hình minh họa, chưa được lựa chọn qua thực nghiệm.
export const recommendationConfig = Object.freeze({
  alpha: 0.5,
  topN: 5,
  positiveRatingThreshold: 4,
  minCommonRatings: 3,
  maxNeighbors: 10,
  normalization: 'min-max-per-user-candidates',
});
