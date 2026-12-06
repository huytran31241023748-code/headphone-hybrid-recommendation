import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db/connection.js';
import { readDemoDataset, seedDemoData } from '../src/db/seed-demo.js';
import { getRatingSummary } from '../src/repositories/ratings.repository.js';
import { product } from './fixtures.js';

test('bundled demo data seeds products, simulated profiles and ratings without credentials', () => {
  const db = openDatabase(':memory:');
  try {
    const dataset = readDemoDataset();
    assert.deepEqual(Object.keys(dataset.users[0]).sort(), ['data_origin', 'display_name', 'user_id']);
    assert.deepEqual(Object.keys(dataset.ratings[0]).sort(), ['product_id', 'rating', 'timestamp', 'user_id']);
    assert.equal(dataset.products.length, 150);
    assert.equal(dataset.users.length, 500);
    assert.equal(dataset.ratings.length, 6694);

    const result = seedDemoData(db, dataset);
    assert.deepEqual(result, {
      applied: true,
      inserted: { products: 150, users: 500, ratings: 6694 },
    });
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Accounts').get().count, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Ratings WHERE product_id = ?').get('HP001').count, 211);
    assert.ok(db.prepare('SELECT AVG(rating) AS average FROM Ratings WHERE product_id = ?').get('HP001').average > 0);
    assert.ok(getRatingSummary(db, { productId: 'HP001' }).reviews.some(review => review.full_name !== 'Người dùng'));
  } finally {
    db.close();
  }
});

test('demo seed is idempotent and does not overwrite existing catalog or ratings', () => {
  const db = openDatabase(':memory:');
  try {
    const existing = product({ name: 'Existing product' });
    db.prepare(`INSERT INTO Products (
      product_id, name, brand, price_vnd, wear_type, connection, anc, battery_hours,
      water_resistance, microphone, color, image_url, description, source_url, checked_date, data_origin
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      existing.product_id, existing.name, existing.brand, existing.price_vnd, existing.wear_type,
      existing.connection, existing.anc, existing.battery_hours, existing.water_resistance,
      existing.microphone, existing.color, existing.image_url, existing.description,
      existing.source_url, existing.checked_date, existing.data_origin,
    );
    db.prepare('INSERT INTO Users (user_id, data_origin) VALUES (?, ?)').run('U001', 'simulated');
    db.prepare('INSERT INTO Ratings (user_id, product_id, rating, timestamp) VALUES (?, ?, ?, ?)')
      .run('U001', 'HP001', 2, '2026-11-30 12:00:00');

    const result = seedDemoData(db, {
      products: [existing],
      users: [
        { user_id: 'U001', display_name: 'Synthetic One', data_origin: 'simulated' },
        { user_id: 'U002', display_name: 'Synthetic Two', data_origin: 'simulated' },
      ],
      ratings: [
        { user_id: 'U001', product_id: 'HP001', rating: '5', timestamp: '2026-11-30 12:00:00' },
        { user_id: 'U002', product_id: 'HP001', rating: '4', timestamp: '2026-11-30 12:00:00' },
      ],
    });
    assert.deepEqual(result, {
      applied: true,
      inserted: { products: 0, users: 2, ratings: 1 },
    });
    assert.equal(db.prepare('SELECT name FROM Products WHERE product_id = ?').get('HP001').name, 'Existing product');
    assert.equal(db.prepare('SELECT display_name FROM Users WHERE user_id = ?').get('U001').display_name, 'Synthetic One');
    assert.equal(db.prepare('SELECT rating FROM Ratings WHERE user_id = ? AND product_id = ?').get('U001', 'HP001').rating, 2);

    db.prepare('DELETE FROM Ratings WHERE user_id = ? AND product_id = ?').run('U002', 'HP001');
    assert.deepEqual(seedDemoData(db, { products: [], users: [], ratings: [] }), {
      applied: false,
      inserted: { products: 0, users: 0, ratings: 0 },
    });
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Ratings WHERE user_id = ?').get('U002').count, 0);
  } finally {
    db.close();
  }
});
