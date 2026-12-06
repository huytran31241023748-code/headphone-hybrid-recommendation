import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db/connection.js';
import { importRecords } from '../src/db/import-data.js';
import { product } from './fixtures.js';

async function start(t) {
  const db = openDatabase(':memory:');
  const app = createApp({ db });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); db.close(); });
  return { db, base: `http://127.0.0.1:${server.address().port}` };
}

test('health checks SQLite and reports unfinished capabilities honestly', async (t) => {
  const { base } = await start(t);
  const response = await fetch(`${base}/api/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.data.database, 'ok');
  assert.equal(body.data.features.authentication, true);
  assert.equal(body.data.features.ratings, true);
  assert.equal(body.data.features.recommendations, false);
});

test('catalog is empty until explicitly imported; then list/search/detail read SQLite', async (t) => {
  const { db, base } = await start(t);
  assert.deepEqual((await (await fetch(`${base}/api/products`)).json()).data, []);
  importRecords(db, 'products', [product()]);
  const list = await (await fetch(`${base}/api/products?q=${encodeURIComponent('kiểm thử')}`)).json();
  assert.equal(list.meta.total, 1);
  assert.equal(list.data[0].product_id, 'HP001');
  const detail = await (await fetch(`${base}/api/products/HP001`)).json();
  assert.equal(detail.data.battery_hours, null);
  assert.equal((await fetch(`${base}/api/products/HP999`)).status, 404);
  assert.equal((await fetch(`${base}/api/products/INVALID`)).status, 400);
  assert.equal((await fetch(`${base}/api/products?q=a&q=b`)).status, 400);
});

test('catalog API aggregates ratings and returns zero/null for unrated products', async (t) => {
  const { db, base } = await start(t);
  importRecords(db, 'products', [
    product({ product_id: 'HP001' }),
    product({ product_id: 'HP002', name: 'Unrated test headset' }),
  ]);
  db.prepare('INSERT INTO Users (user_id, data_origin) VALUES (?, ?)').run('TEST_USER', 'simulated');
  db.prepare('INSERT INTO Ratings (user_id, product_id, rating, timestamp) VALUES (?, ?, ?, ?)').run('TEST_USER', 'HP001', 5, '2026-01-01 12:00:00');
  db.prepare('INSERT INTO Users (user_id, data_origin) VALUES (?, ?)').run('TEST_USER_2', 'simulated');
  db.prepare('INSERT INTO Ratings (user_id, product_id, rating, timestamp) VALUES (?, ?, ?, ?)').run('TEST_USER_2', 'HP001', 3, '2026-01-02 12:00:00');

  const response = await fetch(`${base}/api/products`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.data.map(({ product_id, rating_count, average_rating }) => ({ product_id, rating_count, average_rating })), [
    { product_id: 'HP001', rating_count: 2, average_rating: 4 },
    { product_id: 'HP002', rating_count: 0, average_rating: null },
  ]);
});

test('registration creates an account and separate website profile without automatically logging in', async (t) => {
  const { db, base } = await start(t);
  const response = await fetch(`${base}/api/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ full_name: 'Test', email: 'test@example.com', password: 'Testpass123', confirm_password: 'Testpass123' }),
  });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.match(body.data.user.user_id, /^WEB_/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM Accounts').get().n, 1);
  assert.equal((await (await fetch(`${base}/api/auth/me`)).json()).data.authenticated, false);
});

test('protected endpoints refuse a forged user_id and do not write ratings', async (t) => {
  const { db, base } = await start(t);
  for (const endpoint of ['/api/ratings/me?user_id=U001', '/api/recommendations?user_id=U001']) {
    const response = await fetch(base + endpoint);
    assert.equal(response.status, 401);
  }
  const response = await fetch(`${base}/api/ratings/HP001`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: 'U001', rating: 5 }) });
  assert.equal(response.status, 401);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM Ratings').get().n, 0);
});

test('malformed JSON and missing APIs return structured errors', async (t) => {
  const { base } = await start(t);
  const response = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad json' });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.error.code, 'INVALID_BODY');
  assert.equal(JSON.stringify(body).includes('SyntaxError'), false);
  assert.equal((await fetch(`${base}/api/missing`)).status, 404);
});

test('all planned pages/assets serve; database and environment are not public', async (t) => {
  const { base } = await start(t);
  for (const endpoint of ['/', '/product-detail.html', '/register.html', '/login.html', '/history.html', '/recommendations.html', '/css/base.css', '/js/pages/catalog.js', '/vendor/bootstrap/css/bootstrap.min.css', '/assets/images/placeholders/headphones.svg']) {
    assert.equal((await fetch(base + endpoint)).status, 200, endpoint);
  }
  for (const endpoint of ['/data/runtime/headphones.sqlite', '/.env', '/src/config/env.js', '/missing-page']) {
    assert.equal((await fetch(base + endpoint)).status, 404, endpoint);
  }
});
