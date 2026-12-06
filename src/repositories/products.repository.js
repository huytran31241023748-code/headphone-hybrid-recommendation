export function listProducts(db, search = '') {
  const query = `
    SELECT Products.*,
      COALESCE(rating_summary.rating_count, 0) AS rating_count,
      rating_summary.average_rating
    FROM Products
    LEFT JOIN (
      SELECT product_id, COUNT(*) AS rating_count, AVG(rating) AS average_rating
      FROM Ratings
      GROUP BY product_id
    ) AS rating_summary ON rating_summary.product_id = Products.product_id`;
  if (search) {
    return db.prepare(`${query} WHERE Products.name LIKE ? OR Products.brand LIKE ? ORDER BY Products.product_id`).all(`%${search}%`, `%${search}%`);
  }
  return db.prepare(`${query} ORDER BY Products.product_id`).all();
}

export function findProduct(db, productId) {
  return db.prepare('SELECT * FROM Products WHERE product_id = ?').get(productId) ?? null;
}
