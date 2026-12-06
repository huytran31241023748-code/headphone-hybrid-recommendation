import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db/connection.js';
import { importLocalUsersAndRatings, localImportColumns, summarizeLocalImport } from '../src/db/local-user-import.js';
import { verifyPassword } from '../src/utils/passwords.js';
import { parseCsvContents } from '../src/db/import-local-users.js';
import { importRecords } from '../src/db/import-data.js';
import { product } from './fixtures.js';

const user = (overrides = {}) => ({
  user_id: 'U001',
  user_name: 'Synthetic User',
  email: 'synthetic@example.test',
  password: 'synthetic-passphrase',
  ...overrides,
});
const rating = (overrides = {}) => ({
  user_id: 'U001',
  product_id: 'HP001',
  rating: '4',
  timestamp: '2026-11-30 12:00:00',
  ...overrides,
});

function database() {
  const db = openDatabase(':memory:');
  importRecords(db, 'products', [product()]);
  return db;
}

test('local importer dry-run validates records without writing sensitive data or rows', () => {
  const db = database();
  try {
    const summary = summarizeLocalImport(db, { users: [user()], ratings: [rating()] });
    assert.deepEqual(summary, {
      inputCounts: { products: 0, users: 1, ratings: 1 },
      wouldImport: { products: 0, users: 1, accounts: 1, mappings: 1, ratings: 1 },
      issueCounts: {},
      issueTotal: 0,
    });
    assert.equal(JSON.stringify(summary).includes('synthetic-passphrase'), false);
    assert.equal(JSON.stringify(summary).includes('synthetic@example.test'), false);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Users').get().count, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Accounts').get().count, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Ratings').get().count, 0);
  } finally { db.close(); }
});

test('local importer reports duplicate and database collision categories without values', () => {
  const db = database();
  try {
    importRecords(db, 'users', [{ user_id: 'U009', data_origin: 'simulated' }]);
    importRecords(db, 'ratings', [rating({ user_id: 'U009' })]);
    const summary = summarizeLocalImport(db, {
      users: [user({ user_id: 'U009' }), user({ user_id: 'U009', email: 'SYNTHETIC@example.test' })],
      ratings: [rating({ user_id: 'U009' }), rating({ user_id: 'U009', timestamp: '2026-02-30 12:00:00' })],
    });
    assert.equal(summary.issueCounts.duplicate_email, 1);
    assert.equal(summary.issueCounts.duplicate_user_id, 1);
    assert.equal(summary.issueCounts.existing_rating_pair, 2);
    assert.equal(summary.issueCounts.duplicate_rating_pair, 1);
    assert.equal(summary.issueCounts.invalid_timestamp, 1);
    assert.deepEqual(summary.wouldImport, { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 });
    assert.equal(JSON.stringify(summary).includes('SYNTHETIC@example.test'), false);
  } finally { db.close(); }
});

test('local importer accepts comma and semicolon CSV delimiters using expected headers', () => {
  const comma = 'user_id,user_name,email,password\nU001,Synthetic User,synthetic@example.test,synthetic-passphrase';
  const semicolon = 'user_id;user_name;email;password\nU001;Synthetic User;synthetic@example.test;synthetic-passphrase';
  assert.deepEqual(parseCsvContents(comma, localImportColumns.users), [{
    user_id: 'U001',
    user_name: 'Synthetic User',
    email: 'synthetic@example.test',
    password: 'synthetic-passphrase',
  }]);
  assert.deepEqual(parseCsvContents(semicolon, localImportColumns.users), [{
    user_id: 'U001',
    user_name: 'Synthetic User',
    email: 'synthetic@example.test',
    password: 'synthetic-passphrase',
  }]);
  assert.throws(
    () => parseCsvContents('user_id,user_name,email,password\nU001,"synthetic@example.test', localImportColumns.users),
    { message: 'invalid_columns' },
  );
});

test('local importer links existing unmapped profiles without changing them', async () => {
  const db = database();
  try {
    importRecords(db, 'users', [{ user_id: 'U001', data_origin: 'research' }]);
    const summary = summarizeLocalImport(db, { users: [user()], ratings: [rating()] });
    assert.deepEqual(summary, {
      inputCounts: { products: 0, users: 1, ratings: 1 },
      wouldImport: { products: 0, users: 0, accounts: 1, mappings: 1, ratings: 1 },
      issueCounts: {},
      issueTotal: 0,
    });

    const written = await importLocalUsersAndRatings(db, { users: [user()], ratings: [rating()] });
    assert.equal(written.issueTotal, 0);
    assert.deepEqual({ ...db.prepare('SELECT user_id, data_origin FROM Users').get() }, {
      user_id: 'U001',
      data_origin: 'research',
    });
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Accounts').get().count, 1);
    assert.equal(db.prepare('SELECT user_id FROM User_Account_Mapping').get().user_id, 'U001');
  } finally { db.close(); }
});

test('local importer rejects an existing account mapping for a profile', () => {
  const db = database();
  try {
    importRecords(db, 'users', [{ user_id: 'U001', data_origin: 'research' }]);
    db.prepare(`INSERT INTO Accounts (account_id, email, password_hash, full_name, created_at)
      VALUES (?, ?, ?, ?, ?)`).run('ACC_EXISTING', 'other@example.test', 'hash', 'Existing', '2026-01-01T00:00:00.000Z');
    db.prepare('INSERT INTO User_Account_Mapping (account_id, user_id) VALUES (?, ?)').run('ACC_EXISTING', 'U001');
    const summary = summarizeLocalImport(db, { users: [user()], ratings: [] });
    assert.equal(summary.issueCounts.existing_user_mapping, 1);
    assert.deepEqual(summary.wouldImport, { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 });
  } finally { db.close(); }
});

test('local importer hashes passwords and atomically maps the preserved source ID', async () => {
  const db = database();
  try {
    const summary = await importLocalUsersAndRatings(db, { users: [user()], ratings: [rating()] });
    assert.equal(summary.issueTotal, 0);
    assert.equal(db.prepare('SELECT user_id FROM Users').get().user_id, 'U001');
    const account = db.prepare(`SELECT a.password_hash, m.user_id FROM Accounts a
      JOIN User_Account_Mapping m USING (account_id)`).get();
    assert.equal(account.user_id, 'U001');
    assert.equal(account.password_hash.startsWith('scrypt$32768$8$3$'), true);
    assert.equal(await verifyPassword('synthetic-passphrase', account.password_hash), true);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Ratings').get().count, 1);
  } finally { db.close(); }
});

test('dry-run validates synthetic products prospectively and combined write preserves simulated origin', async () => {
  const db = openDatabase(':memory:');
  const demoProduct = product({ product_id: 'HP002' });
  const demoRating = rating({ product_id: 'HP002' });
  const batch = { users: [user()], ratings: [demoRating], products: [demoProduct] };
  try {
    const summary = summarizeLocalImport(db, batch);
    assert.deepEqual(summary, {
      inputCounts: { products: 1, users: 1, ratings: 1 },
      wouldImport: { products: 1, users: 1, accounts: 1, mappings: 1, ratings: 1 },
      issueCounts: {},
      issueTotal: 0,
    });
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Products').get().count, 0);

    const written = await importLocalUsersAndRatings(db, batch);
    assert.equal(written.issueTotal, 0);
    assert.equal(db.prepare('SELECT data_origin FROM Products WHERE product_id = ?').get('HP002').data_origin, 'simulated');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Ratings').get().count, 1);
  } finally { db.close(); }
});

test('demo product collisions block the batch without overwriting existing products', () => {
  const db = database();
  try {
    const summary = summarizeLocalImport(db, {
      users: [user()],
      ratings: [rating()],
      products: [product({ name: 'Synthetic replacement' })],
    });
    assert.equal(summary.issueCounts.existing_product, 1);
    assert.deepEqual(summary.wouldImport, { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 });
    assert.equal(db.prepare('SELECT name FROM Products WHERE product_id = ?').get('HP001').name, 'Tai nghe kiểm thử');
  } finally { db.close(); }
});

test('demo product validation rejects invalid synthetic catalog records', () => {
  const db = openDatabase(':memory:');
  try {
    const summary = summarizeLocalImport(db, {
      users: [user()],
      ratings: [rating({ product_id: 'HP002' })],
      products: [product({ product_id: 'HP002', price_vnd: null, data_origin: 'collected' })],
    });
    assert.equal(summary.issueCounts.invalid_product_record, 1);
    assert.deepEqual(summary.wouldImport, { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 });
  } finally { db.close(); }
});

test('local importer rolls back all inserts when password hashing fails', async () => {
  const db = database();
  try {
    const summary = await importLocalUsersAndRatings(
      db,
      { users: [user()], ratings: [rating()] },
      { passwordHasher: async () => { throw new Error('sensitive failure'); } },
    );
    assert.deepEqual(summary.issueCounts, { import_failed: 1 });
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Products').get().count, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Users').get().count, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Accounts').get().count, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM Ratings').get().count, 0);
  } finally { db.close(); }
});

test('local importer rejects bad ratings and missing product references', () => {
  const db = database();
  try {
    const summary = summarizeLocalImport(db, {
      users: [user()],
      ratings: [rating({ rating: 6 }), rating({ product_id: 'HP999' })],
    });
    assert.equal(summary.issueCounts.invalid_rating_value, 1);
    assert.equal(summary.issueCounts.unknown_product, 1);
    assert.deepEqual(summary.wouldImport, { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 });
  } finally { db.close(); }
});
