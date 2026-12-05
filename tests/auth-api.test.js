import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createApp } from '../src/app.js';
import { openDatabase, applyMigrations } from '../src/db/connection.js';
import { readConfig } from '../src/config/env.js';
import { hashPassword, verifyPassword } from '../src/utils/passwords.js';

const account = (email = 'test@example.com') => ({ email, full_name: 'Test User', password: 'Testpass123', confirm_password: 'Testpass123' });
async function start(t, { filename = ':memory:', env = {} } = {}) {
  const db = openDatabase(filename);
  const server = createApp({ db, config: readConfig(env) }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  let stopped = false;
  async function stop() {
    if (stopped) return;
    stopped = true;
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
  t.after(stop);
  return {
    db, base, stop,
    request: (endpoint, { method = 'GET', body, cookie, headers = {} } = {}) => fetch(base + endpoint, {
      method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  };
}
const cookieOf = response => response.headers.get('set-cookie').split(';')[0];
async function login(app, body = account(), cookie) {
  const response = await app.request('/api/auth/login', { method: 'POST', body, cookie });
  assert.equal(response.status, 200);
  return { response, cookie: cookieOf(response), user: (await response.json()).data.user };
}
async function registered(t, options) {
  const app = await start(t, options);
  const r = await app.request('/api/auth/register', { method: 'POST', body: account() });
  assert.equal(r.status, 201);
  return app;
}

test('password hashing uses independent salts and verifies without storing plaintext', async () => {
  const first = await hashPassword('Testpass123');
  const second = await hashPassword('Testpass123');
  assert.notEqual(first, second);
  assert.match(first, /^scrypt\$32768\$8\$3\$/);
  assert.equal(await verifyPassword('Testpass123', first), true);
  assert.equal(await verifyPassword('Otherpass123', first), false);
  assert.equal(await verifyPassword('Testpass123', 'invalid'), false);
});

test('registration creates an isolated website profile and ignores forged identity fields', async t => {
  const app = await start(t);
  app.db.prepare('INSERT INTO Users (user_id, data_origin) VALUES (?, ?)').run('U001', 'simulated');
  const r = await app.request('/api/auth/register', { method: 'POST', body: { ...account('Mixed@Example.com'), full_name: '  Test User  ', user_id: 'U001', account_id: 'FORGED' } });
  assert.equal(r.status, 201);
  const user = (await r.json()).data.user;
  assert.equal(user.email, 'mixed@example.com');
  assert.equal(user.full_name, 'Test User');
  assert.equal(user.created_at, app.db.prepare('SELECT created_at FROM Accounts WHERE account_id = ?').get(user.account_id).created_at);
  assert.match(user.created_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(user.account_id, /^ACC_/);
  assert.match(user.user_id, /^WEB_/);
  assert.equal(app.db.prepare('SELECT data_origin FROM Users WHERE user_id = ?').get(user.user_id).data_origin, 'website');
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM Ratings').get().n, 0);
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM User_Account_Mapping WHERE user_id = ?').get('U001').n, 0);
  const stored = app.db.prepare('SELECT password_hash FROM Accounts').get().password_hash;
  assert.notEqual(stored, account().password);
  assert.equal(JSON.stringify(user).includes('password'), false);
  assert.equal(r.headers.get('set-cookie'), null);
});

test('duplicate emails are rejected case-insensitively without orphan accounts or profiles', async t => {
  const app = await registered(t);
  const r = await app.request('/api/auth/register', { method: 'POST', body: account('TEST@EXAMPLE.COM') });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).error.code, 'EMAIL_IN_USE');
  for (const table of ['Accounts', 'Users', 'User_Account_Mapping']) assert.equal(app.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n, 1);
});

test('failed mapping writes roll back both account and profile', async t => {
  const app = await start(t);
  app.db.exec("CREATE TRIGGER fail_mapping BEFORE INSERT ON User_Account_Mapping BEGIN SELECT RAISE(ABORT, 'Test mapping failure'); END");
  const r = await app.request('/api/auth/register', { method: 'POST', body: account() });
  assert.equal(r.status, 500);
  const body = JSON.stringify(await r.json());
  assert.equal(body.includes('mapping failure'), false);
  for (const table of ['Accounts', 'Users', 'User_Account_Mapping']) assert.equal(app.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n, 0);
});

test('login issues an opaque HttpOnly cookie; me uses its mapped identity', async t => {
  const app = await registered(t);
  const signed = await login(app, account('TEST@EXAMPLE.COM'));
  const cookieHeader = signed.response.headers.get('set-cookie');
  assert.match(cookieHeader, /HttpOnly/i);
  assert.match(cookieHeader, /SameSite=Lax/i);
  assert.match(cookieHeader, /Path=\//);
  const token = signed.cookie.slice(signed.cookie.indexOf('=') + 1);
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(app.db.prepare('SELECT session_hash FROM Account_Sessions').get().session_hash, token);
  const me = await (await app.request('/api/auth/me?user_id=U001&account_id=FORGED', { cookie: signed.cookie })).json();
  assert.equal(me.data.authenticated, true);
  assert.equal(me.data.authentication_implemented, true);
  assert.deepEqual(me.data.user, signed.user);
  assert.equal(me.data.user.password_hash, undefined);
});

test('unknown email and wrong password return the same credential error', async t => {
  const app = await registered(t);
  const results = [];
  for (const body of [{ ...account(), password: 'Wrongpass123' }, account('missing@example.com')]) {
    const r = await app.request('/api/auth/login', { method: 'POST', body });
    assert.equal(r.status, 401);
    assert.equal(r.headers.get('set-cookie'), null);
    results.push(await r.json());
  }
  assert.deepEqual(results[0], results[1]);
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM Account_Sessions').get().n, 0);
});

test('relogin rotates the session and invalidates the previous cookie', async t => {
  const app = await registered(t);
  const first = await login(app);
  const second = await login(app, account(), first.cookie);
  assert.notEqual(second.cookie, first.cookie);
  assert.equal((await (await app.request('/api/auth/me', { cookie: first.cookie })).json()).data.authenticated, false);
  assert.equal((await (await app.request('/api/auth/me', { cookie: second.cookie })).json()).data.authenticated, true);
});

test('logout invalidates server-side state and remains idempotent', async t => {
  const app = await registered(t);
  const signed = await login(app);
  const response = await app.request('/api/auth/logout', { method: 'POST', body: {}, cookie: signed.cookie });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
  assert.equal((await (await app.request('/api/auth/me', { cookie: signed.cookie })).json()).data.authenticated, false);
  assert.equal((await app.request('/api/ratings/me', { cookie: signed.cookie })).status, 401);
  assert.equal((await app.request('/api/auth/logout', { method: 'POST', body: {} })).status, 200);
});

test('expired, forged and duplicate cookies cannot authenticate', async t => {
  const app = await registered(t);
  const signed = await login(app);
  app.db.prepare('UPDATE Account_Sessions SET created_at = ?, expires_at = ?').run(Date.now() - 2000, Date.now() - 1000);
  for (const cookie of [signed.cookie, `headphone.sid=${'a'.repeat(64)}`, 'headphone.sid=malformed', `${signed.cookie}; ${signed.cookie}`]) {
    assert.equal((await (await app.request('/api/auth/me', { cookie })).json()).data.authenticated, false);
  }
});

test('multiple browser sessions stay on their own account when another logs out', async t => {
  const app = await registered(t);
  await app.request('/api/auth/register', { method: 'POST', body: account('second@example.com') });
  const first = await login(app);
  const second = await login(app, account('second@example.com'));
  assert.notEqual(first.user.user_id, second.user.user_id);
  await app.request('/api/auth/logout', { method: 'POST', body: {}, cookie: first.cookie });
  const me = await (await app.request('/api/auth/me', { cookie: second.cookie })).json();
  assert.equal(me.data.user.email, 'second@example.com');
});

test('cross-site mutations are rejected without changing accounts or sessions', async t => {
  const app = await registered(t);
  const signed = await login(app);
  for (const headers of [{ Origin: 'https://other.example' }, { Origin: 'null' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await app.request('/api/auth/logout', { method: 'POST', body: {}, cookie: signed.cookie, headers })).status, 403);
  }
  assert.equal((await (await app.request('/api/auth/me', { cookie: signed.cookie })).json()).data.authenticated, true);
  const sameOrigin = await app.request('/api/auth/logout', { method: 'POST', body: {}, cookie: signed.cookie, headers: { Origin: app.base } });
  assert.equal(sameOrigin.status, 200);
});

test('password validation and confirmation errors never create data', async t => {
  const app = await start(t);
  for (const body of [{ ...account(), password: 'short' }, { ...account(), confirm_password: 'Mismatch123' }, { ...account(), full_name: '' }]) {
    assert.equal((await app.request('/api/auth/register', { method: 'POST', body })).status, 400);
  }
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM Accounts').get().n, 0);
});

test('session migration preserves existing data and can be applied repeatedly', async t => {
  const app = await registered(t);
  const signed = await login(app);
  applyMigrations(app.db);
  applyMigrations(app.db);
  assert.equal((await (await app.request('/api/auth/me', { cookie: signed.cookie })).json()).data.authenticated, true);
});

test('sessions persist across a server/database restart until expiration', async t => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'headphone-auth-'));
  const filename = path.join(directory, 'test.sqlite');
  try {
    const first = await registered(t, { filename });
    const signed = await login(first);
    await first.stop();
    const second = await start(t, { filename });
    assert.equal((await (await second.request('/api/auth/me', { cookie: signed.cookie })).json()).data.user.account_id, signed.user.account_id);
    await second.stop();
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('production cookies have the host prefix and Secure flag', async t => {
  const app = await registered(t, { env: { NODE_ENV: 'production', APP_ORIGIN: 'https://site.example' } });
  const signed = await login(app);
  const header = signed.response.headers.get('set-cookie');
  assert.match(header, /^__Host-headphone.sid=/);
  assert.match(header, /; Secure/i);
});

test('rating summary and upsert follow account session without duplicate rows', async t => {
  const app = await registered(t);
  app.db.prepare(`INSERT INTO Products
    (product_id,name,brand,price_vnd,wear_type,connection,anc,battery_hours,water_resistance,microphone,color,image_url,description,source_url,checked_date,data_origin)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    'HP001', 'Tai nghe kiểm thử', 'Test', 1000000, 'Over-ear', 'Both', 1,
    null, null, 'Có', 'Đen', null, 'Kiểm thử đánh giá.', null, null, 'simulated',
  );

  const publicSummary = await (await app.request('/api/ratings/HP001')).json();
  assert.equal(publicSummary.data.rating_count, 0);
  assert.equal(publicSummary.data.average_rating, null);
  assert.equal(publicSummary.data.current_rating, null);
  assert.equal((await app.request('/api/ratings/HP001', { method: 'PUT', body: { rating: 5 } })).status, 401);

  const signed = await login(app);
  const first = await app.request('/api/ratings/HP001', {
    method: 'PUT', body: { rating: 5 }, cookie: signed.cookie,
  });
  assert.equal(first.status, 200);
  assert.equal((await first.json()).data.updated_at, null);
  let summary = await (await app.request('/api/ratings/HP001', { cookie: signed.cookie })).json();
  assert.equal(summary.data.rating_count, 1);
  assert.equal(summary.data.average_rating, 5);
  assert.equal(summary.data.current_rating, 5);

  const update = await app.request('/api/ratings/HP001', {
    method: 'PUT', body: { rating: 4 }, cookie: signed.cookie,
  });
  assert.equal(update.status, 200);
  const updatedRating = (await update.json()).data;
  assert.match(updatedRating.updated_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(updatedRating.updated_at, updatedRating.timestamp);
  summary = await (await app.request('/api/ratings/HP001', { cookie: signed.cookie })).json();
  assert.equal(summary.data.rating_count, 1);
  assert.equal(summary.data.average_rating, 4);
  assert.equal(summary.data.current_rating, 4);
  assert.equal(summary.data.reviews.length, 1);
  assert.equal(summary.data.reviews[0].user_id, signed.user.user_id);
  assert.equal(summary.data.reviews[0].full_name, signed.user.full_name);
  assert.equal(summary.data.reviews[0].rating, 4);
  assert.equal(summary.data.reviews[0].updated_at, updatedRating.updated_at);
  assert.match(summary.data.reviews[0].timestamp, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(summary.data.reviews[0].is_current_user, true);
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM Ratings').get().n, 1);

  const history = await (await app.request('/api/ratings/me', { cookie: signed.cookie })).json();
  assert.equal(history.data.length, 1);
  assert.equal(history.data[0].product_id, 'HP001');
  assert.equal(history.data[0].rating, 4);
  assert.equal(history.data[0].updated_at, updatedRating.updated_at);
});

test('rating deletion is owner-only, updates summaries, and writes an audit record', async t => {
  const app = await registered(t);
  app.db.prepare(`INSERT INTO Products
    (product_id,name,brand,price_vnd,wear_type,connection,anc,battery_hours,water_resistance,microphone,color,image_url,description,source_url,checked_date,data_origin)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    'HP001', 'Tai nghe kiểm thử', 'Test', 1000000, 'Over-ear', 'Both', 1,
    null, null, 'Có', 'Đen', null, 'Kiểm thử xóa đánh giá.', null, null, 'simulated',
  );
  const owner = await login(app);
  const otherAccount = account('other@example.com');
  const registration = await app.request('/api/auth/register', { method: 'POST', body: otherAccount });
  assert.equal(registration.status, 201);
  const other = await login(app, otherAccount);
  const attackerAccount = account('attacker@example.com');
  assert.equal((await app.request('/api/auth/register', {
    method: 'POST', body: attackerAccount,
  })).status, 201);
  const attacker = await login(app, attackerAccount);

  const ownerRatingResponse = await app.request('/api/ratings/HP001', {
    method: 'PUT', body: { rating: 5 }, cookie: owner.cookie,
  });
  assert.equal(ownerRatingResponse.status, 200);
  const ownerRating = (await ownerRatingResponse.json()).data;
  assert.equal((await app.request('/api/ratings/HP001', {
    method: 'PUT', body: { rating: 3 }, cookie: other.cookie,
  })).status, 200);
  assert.equal((await app.request('/api/ratings/HP001', { method: 'DELETE' })).status, 401);

  const forbiddenDelete = await app.request('/api/ratings/HP001', {
    method: 'DELETE', cookie: attacker.cookie,
  });
  assert.equal(forbiddenDelete.status, 404);
  assert.equal((await (await app.request('/api/ratings/HP001')).json()).data.rating_count, 2);
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM Rating_Deletion_Audit').get().n, 0);

  const response = await app.request('/api/ratings/HP001', {
    method: 'DELETE', cookie: owner.cookie,
  });
  assert.equal(response.status, 200);
  const deletion = (await response.json()).data;
  assert.equal(deletion.product_id, 'HP001');
  assert.match(deletion.deleted_at, /^\d{4}-\d{2}-\d{2}T/);

  const summary = (await (await app.request('/api/ratings/HP001', { cookie: owner.cookie })).json()).data;
  assert.equal(summary.rating_count, 1);
  assert.equal(summary.average_rating, 3);
  assert.equal(summary.current_rating, null);
  assert.equal(summary.reviews.length, 1);
  assert.equal(summary.reviews[0].user_id, other.user.user_id);
  const history = (await (await app.request('/api/ratings/me', { cookie: owner.cookie })).json()).data;
  assert.deepEqual(history, []);

  const audit = app.db.prepare('SELECT * FROM Rating_Deletion_Audit').get();
  assert.equal(audit.action, 'DELETE');
  assert.equal(audit.actor_account_id, owner.user.account_id);
  assert.equal(audit.user_id, owner.user.user_id);
  assert.equal(audit.product_id, 'HP001');
  assert.equal(audit.rating, 5);
  assert.equal(audit.rating_timestamp, ownerRating.timestamp);
  assert.equal(audit.deleted_at, deletion.deleted_at);

  const duplicateDelete = await app.request('/api/ratings/HP001', {
    method: 'DELETE', cookie: owner.cookie,
  });
  assert.equal(duplicateDelete.status, 404);
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM Rating_Deletion_Audit').get().n, 1);
});

test('auth endpoints rate-limit repeated requests', async t => {
  const app = await start(t);
  for (let i = 0; i < 30; i++) assert.equal((await app.request('/api/auth/login', { method: 'POST', body: {} })).status, 400);
  const blocked = await app.request('/api/auth/login', { method: 'POST', body: {} });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('Retry-After')) > 0);
});

test('signed-in ratings work and unfinished recommendations remain 501', async t => {
  const app = await registered(t);
  const signed = await login(app);
  const history = await app.request('/api/ratings/me', { cookie: signed.cookie });
  assert.equal(history.status, 200);
  assert.deepEqual((await history.json()).data, []);
  const recommendations = await app.request('/api/recommendations', { cookie: signed.cookie });
  assert.equal(recommendations.status, 501);
  assert.equal((await recommendations.json()).error.code, 'NOT_IMPLEMENTED');
  assert.equal(app.db.prepare('SELECT COUNT(*) n FROM Ratings').get().n, 0);
});

test('bad authentication configuration is rejected', () => {
  assert.throws(() => readConfig({ SESSION_TTL_SECONDS: '0' }));
  assert.throws(() => readConfig({ APP_ORIGIN: 'https://site.example/path' }));
});
