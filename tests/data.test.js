import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase, applyMigrations } from '../src/db/connection.js';
import { importRecords, readDataFile } from '../src/db/import-data.js';
import { product } from './fixtures.js';

test('migrations are repeatable and do not erase previously imported data', () => {
  const db = openDatabase(':memory:');
  try {
    importRecords(db, 'products', [product()]); applyMigrations(db);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM Products').get().n, 1);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM schema_migrations').get().n, 7);
  } finally { db.close(); }
});

test('invalid product batch is rolled back without partially importing', () => {
  const db = openDatabase(':memory:');
  try {
    assert.throws(() => importRecords(db, 'products', [product(), product({ product_id: 'HP002', anc: 9 })]));
    assert.equal(db.prepare('SELECT COUNT(*) n FROM Products').get().n, 0);
    assert.throws(() => importRecords(db, 'products', [product({ price_vnd: '' })]));
  } finally { db.close(); }
});

test('ratings enforce references, integer stars, uniqueness and no demo scenario IDs', () => {
  const db = openDatabase(':memory:');
  const rating = { user_id: 'U001', product_id: 'HP001', rating: 4, timestamp: '2026-11-30 12:00:00' };
  try {
    importRecords(db, 'products', [product()]);
    importRecords(db, 'users', [{ user_id: 'U001', data_origin: 'simulated' }]);
    assert.throws(() => importRecords(db, 'ratings', [{ ...rating, user_id: 'U999' }]));
    for (const invalid of [0, 6, 2.5, '', null, true]) assert.throws(() => importRecords(db, 'ratings', [{ ...rating, rating: invalid }]));
    assert.throws(() => importRecords(db, 'ratings', [{ ...rating, user_id: 'DEMO_NEW' }]));
    importRecords(db, 'ratings', [rating]);
    assert.throws(() => importRecords(db, 'ratings', [rating]));
    assert.equal(db.prepare('SELECT COUNT(*) n FROM Ratings').get().n, 1);
    assert.equal(db.prepare('SELECT updated_at FROM Ratings').get().updated_at, null);
  } finally { db.close(); }
});

test('CSV reader preserves quoted commas and empty optional fields', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'headphone-csv-'));
  try {
    const file = path.join(directory, 'products.csv');
    writeFileSync(file, '\uFEFFproduct_id,name,image_url\nHP001,"Tai nghe, kiểm thử",\n'.replaceAll('\\uFEFF', '\uFEFF').replaceAll('\\n', '\n'));
    const rows = readDataFile(file);
    assert.equal(rows[0].name, 'Tai nghe, kiểm thử');
    assert.equal(rows[0].image_url, '');
  } finally { rmSync(directory, { recursive: true }); }
});
