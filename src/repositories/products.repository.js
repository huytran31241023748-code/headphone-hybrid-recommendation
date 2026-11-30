export function listProducts(db, search = '') {
  if (search) {
    return db.prepare('SELECT * FROM Products WHERE name LIKE ? OR brand LIKE ? ORDER BY product_id').all(`%${search}%`, `%${search}%`);
  }
  return db.prepare('SELECT * FROM Products ORDER BY product_id').all();
}

export function findProduct(db, productId) {
  return db.prepare('SELECT * FROM Products WHERE product_id = ?').get(productId) ?? null;
}
