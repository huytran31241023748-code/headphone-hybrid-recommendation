import { AppError } from '../utils/errors.js';

function accountUserId(db, accountId) {
  return db.prepare(`SELECT u.user_id
    FROM User_Account_Mapping m
    JOIN Users u ON u.user_id = m.user_id
    WHERE m.account_id = ?`).get(accountId)?.user_id ?? null;
}

export function listRatingsForUser(db, { accountId }) {
  const userId = accountUserId(db, accountId);
  if (!userId) throw new AppError(409, 'PROFILE_REQUIRED', 'Tài khoản chưa có hồ sơ hợp lệ.');
  return db.prepare(`SELECT r.product_id, p.name, p.brand, p.image_url,
      r.rating, r.timestamp, r.updated_at
    FROM Ratings r
    JOIN Products p ON p.product_id = r.product_id
    WHERE r.user_id = ?
    ORDER BY r.timestamp DESC, r.product_id ASC`).all(userId);
}

export function upsertRating(db, { accountId, productId, rating }) {
  const userId = accountUserId(db, accountId);
  if (!userId) throw new AppError(409, 'PROFILE_REQUIRED', 'Tài khoản chưa có hồ sơ hợp lệ.');
  if (!db.prepare('SELECT 1 FROM Products WHERE product_id = ?').get(productId)) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
  }

  const timestamp = new Date().toISOString();
  db.prepare(`INSERT INTO Ratings (user_id, product_id, rating, timestamp, updated_at)
    VALUES (?, ?, ?, ?, NULL)
    ON CONFLICT(user_id, product_id) DO UPDATE SET
      rating = excluded.rating,
      timestamp = excluded.timestamp,
      updated_at = excluded.timestamp
  `).run(userId, productId, rating, timestamp);
  return db.prepare(`SELECT product_id, rating, timestamp, updated_at FROM Ratings
    WHERE user_id = ? AND product_id = ?`).get(userId, productId);
}

export function deleteRating(db, { accountId, productId }) {
  const userId = accountUserId(db, accountId);
  if (!userId) throw new AppError(409, 'PROFILE_REQUIRED', 'Tài khoản chưa có hồ sơ hợp lệ.');
  if (!db.prepare('SELECT 1 FROM Products WHERE product_id = ?').get(productId)) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db.prepare(`SELECT rating, timestamp FROM Ratings
      WHERE user_id = ? AND product_id = ?`).get(userId, productId);
    if (!existing) throw new AppError(404, 'RATING_NOT_FOUND', 'Không tìm thấy đánh giá của bạn.');

    const deletedAt = new Date().toISOString();
    db.prepare(`INSERT INTO Rating_Deletion_Audit
      (action, actor_account_id, user_id, product_id, rating, rating_timestamp, deleted_at)
      VALUES ('DELETE', ?, ?, ?, ?, ?, ?)`)
      .run(accountId, userId, productId, existing.rating, existing.timestamp, deletedAt);
    const result = db.prepare('DELETE FROM Ratings WHERE user_id = ? AND product_id = ?')
      .run(userId, productId);
    if (result.changes !== 1) throw new AppError(404, 'RATING_NOT_FOUND', 'Không tìm thấy đánh giá của bạn.');
    db.exec('COMMIT');
    return { product_id: productId, deleted_at: deletedAt };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function getRatingSummary(db, { productId, accountId = null }) {
  if (!db.prepare('SELECT 1 FROM Products WHERE product_id = ?').get(productId)) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
  }
  const aggregate = db.prepare(`SELECT COUNT(*) AS rating_count,
      AVG(rating) AS average_rating
    FROM Ratings WHERE product_id = ?`).get(productId);
  const rows = db.prepare(`SELECT rating, COUNT(*) AS count
    FROM Ratings WHERE product_id = ? GROUP BY rating`).all(productId);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of rows) distribution[row.rating] = row.count;

  let currentRating = null;
  let currentUserId = null;
  if (accountId) {
    currentUserId = accountUserId(db, accountId);
    if (currentUserId) {
      currentRating = db.prepare(`SELECT rating FROM Ratings
        WHERE user_id = ? AND product_id = ?`).get(currentUserId, productId)?.rating ?? null;
    }
  }

  const reviews = db.prepare(`SELECT r.user_id,
      COALESCE(a.full_name, u.display_name, 'Người dùng') AS full_name,
      r.rating, r.timestamp, r.updated_at
    FROM Ratings r
    LEFT JOIN User_Account_Mapping m ON m.user_id = r.user_id
    LEFT JOIN Accounts a ON a.account_id = m.account_id
    LEFT JOIN Users u ON u.user_id = r.user_id
    WHERE r.product_id = ?
    ORDER BY r.timestamp DESC, r.user_id ASC`).all(productId)
    .map(review => ({ ...review, is_current_user: review.user_id === currentUserId }));

  return {
    product_id: productId,
    rating_count: aggregate.rating_count,
    average_rating: aggregate.rating_count ? Number(aggregate.average_rating) : null,
    distribution,
    current_rating: currentRating,
    reviews,
  };
}
