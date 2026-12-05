function demoRatingKey(userId, productId) {
  return `headphone.demo.rating:${encodeURIComponent(userId)}:${encodeURIComponent(productId)}`;
}

const demoDeletionLogKey = 'headphone.demo.rating-deletions';

function getDemoRating(userId, productId) {
  const raw = window.sessionStorage.getItem(demoRatingKey(userId, productId));
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    if (Number.isInteger(saved) && saved >= 1 && saved <= 5) {
      return { rating: saved, timestamp: new Date().toISOString() };
    }
    if (Number.isInteger(saved.rating) && saved.rating >= 1 && saved.rating <= 5
      && typeof saved.timestamp === 'string') return saved;
  } catch {
    const rating = Number(raw);
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
      return { rating, timestamp: new Date().toISOString() };
    }
  }
  return null;
}

export function saveDemoRating(user, productId, rating, savedReview = null) {
  const previous = getDemoRating(user.user_id, productId);
  const timestamp = savedReview?.timestamp || new Date().toISOString();
  const review = {
    user_id: user.user_id,
    full_name: user.full_name,
    product_id: productId,
    rating,
    timestamp,
    is_current_user: true,
  };
  const updatedAt = savedReview?.updated_at || (previous ? timestamp : null);
  if (updatedAt) review.updated_at = updatedAt;
  window.sessionStorage.setItem(demoRatingKey(user.user_id, productId), JSON.stringify(review));
  return review;
}

export function removeDemoRating(userId, productId) {
  window.sessionStorage.removeItem(demoRatingKey(userId, productId));
}

export function deleteDemoRating(user, productId) {
  if (!user?.user_id) throw new TypeError('Cần tài khoản hiện tại để xóa đánh giá demo.');
  const saved = getDemoRating(user.user_id, productId);
  if (!saved) throw new Error('Không tìm thấy đánh giá demo của bạn.');

  const deletedAt = new Date().toISOString();
  const audit = JSON.parse(window.sessionStorage.getItem(demoDeletionLogKey) || '[]');
  if (!Array.isArray(audit)) throw new TypeError('Nhật ký xóa đánh giá demo không hợp lệ.');
  audit.push({
    action: 'DELETE',
    user_id: user.user_id,
    product_id: productId,
    rating: saved.rating,
    timestamp: saved.timestamp,
    deleted_at: deletedAt,
  });
  window.sessionStorage.setItem(demoDeletionLogKey, JSON.stringify(audit));
  removeDemoRating(user.user_id, productId);
  return { product_id: productId, deleted_at: deletedAt };
}

function getDemoReviews(productId, user) {
  const prefix = 'headphone.demo.rating:';
  const productSuffix = `:${encodeURIComponent(productId)}`;
  const reviews = [];

  for (let index = 0; index < window.sessionStorage.length; index++) {
    const key = window.sessionStorage.key(index);
    if (!key || !key.startsWith(prefix) || !key.endsWith(productSuffix)) continue;

    const encodedUserId = key.slice(prefix.length, key.length - productSuffix.length);
    const userId = decodeURIComponent(encodedUserId);
    const saved = getDemoRating(userId, productId);
    if (!saved) continue;

    reviews.push({
      ...saved,
      product_id: productId,
      user_id: saved.user_id || userId,
      full_name: saved.full_name || (user?.user_id === userId ? user.full_name : undefined),
      is_current_user: user?.user_id === userId,
    });
  }

  return reviews.sort((left, right) => right.timestamp.localeCompare(left.timestamp));
}

export function getDemoRatingsForUser(user) {
  if (!user?.user_id) return [];
  const keyPrefix = `headphone.demo.rating:${encodeURIComponent(user.user_id)}:`;
  const ratings = [];

  for (let index = 0; index < window.sessionStorage.length; index++) {
    const key = window.sessionStorage.key(index);
    if (!key || !key.startsWith(keyPrefix)) continue;

    const productId = decodeURIComponent(key.slice(keyPrefix.length));
    const saved = getDemoRating(user.user_id, productId);
    if (!saved) continue;

    ratings.push({
      ...saved,
      product_id: productId,
      user_id: user.user_id,
      full_name: saved.full_name || user.full_name,
      is_current_user: true,
    });
  }

  return ratings.sort((left, right) => right.timestamp.localeCompare(left.timestamp));
}

export function getDemoRatingSummary(productId, user = null) {
  const reviews = getDemoReviews(productId, user);
  const ratingCount = reviews.length;
  const averageRating = ratingCount
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / ratingCount
    : null;
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const review of reviews) distribution[review.rating]++;
  const ownReview = reviews.find(review => review.is_current_user);
  return {
    product_id: productId,
    average_rating: averageRating,
    rating_count: ratingCount,
    distribution,
    current_rating: ownReview?.rating ?? null,
    reviews,
  };
}
