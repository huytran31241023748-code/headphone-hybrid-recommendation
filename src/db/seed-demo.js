import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readConfig } from '../config/env.js';
import { MOCK_HEADPHONES } from '../../public/js/core/mock-data.js';
import { openDatabase } from './connection.js';

const seedName = 'simulated-ratings-v2';
const demoDataDirectory = fileURLToPath(new URL('../../data/demo/', import.meta.url));
const productColumns = [
  'product_id', 'name', 'brand', 'price_vnd', 'wear_type', 'connection', 'anc',
  'battery_hours', 'water_resistance', 'microphone', 'color', 'image_url',
  'description', 'source_url', 'checked_date', 'data_origin',
];

function readCsv(filename, expectedColumns) {
  const contents = readFileSync(path.join(demoDataDirectory, filename), 'utf8');
  const records = parse(contents, { columns: true, bom: true, skip_empty_lines: true, trim: true });
  if (!records.length || Object.keys(records[0]).join(',') !== expectedColumns.join(',')) {
    throw new Error('Tệp dữ liệu demo không đúng cấu trúc.');
  }
  if (records.some(record => Object.keys(record).join(',') !== expectedColumns.join(','))) {
    throw new Error('Tệp dữ liệu demo không đồng nhất cấu trúc.');
  }
  return records;
}

export function readDemoDataset() {
  return {
    products: MOCK_HEADPHONES.map(product => ({
      ...product,
      source_url: null,
      checked_date: null,
      data_origin: 'simulated',
    })),
    users: readCsv('users.csv', ['user_id', 'display_name', 'data_origin']),
    ratings: readCsv('ratings.csv', ['user_id', 'product_id', 'rating', 'timestamp']),
  };
}

function validateDataset({ products, users, ratings }) {
  if (![products, users, ratings].every(Array.isArray) || !products.length || !users.length || !ratings.length) {
    throw new Error('Bộ dữ liệu demo phải có sản phẩm, hồ sơ và đánh giá.');
  }

  const productIds = new Set();
  for (const product of products) {
    if (!product || !/^HP\d{3,}$/.test(product.product_id) || product.data_origin !== 'simulated'
      || productIds.has(product.product_id)) {
      throw new Error('Catalog demo không hợp lệ.');
    }
    productIds.add(product.product_id);
  }

  const userIds = new Set();
  for (const user of users) {
    if (!user || Object.keys(user).sort().join(',') !== 'data_origin,display_name,user_id'
      || !/^U\d{3,}$/.test(user.user_id) || typeof user.display_name !== 'string'
      || !user.display_name.trim()
      || user.data_origin !== 'simulated'
      || userIds.has(user.user_id)) {
      throw new Error('Hồ sơ demo không hợp lệ.');
    }
    userIds.add(user.user_id);
  }

  const ratingPairs = new Set();
  for (const rating of ratings) {
    if (!rating || Object.keys(rating).sort().join(',') !== 'product_id,rating,timestamp,user_id'
      || !userIds.has(rating.user_id) || !productIds.has(rating.product_id)
      || !/^[1-5]$/.test(String(rating.rating))
      || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(rating.timestamp)
      || !Number.isFinite(Date.parse(rating.timestamp))) {
      throw new Error('Đánh giá demo không hợp lệ.');
    }
    const pair = `${rating.user_id}\0${rating.product_id}`;
    if (ratingPairs.has(pair)) throw new Error('Bộ dữ liệu demo có cặp đánh giá trùng.');
    ratingPairs.add(pair);
  }
}

export function seedDemoData(db, dataset) {
  const priorSeed = db.prepare('SELECT seed_name FROM Demo_Seed_State WHERE seed_name = ?').get(seedName);
  if (priorSeed) {
    return { applied: false, inserted: { products: 0, users: 0, ratings: 0 } };
  }

  const source = dataset ?? readDemoDataset();
  validateDataset(source);
  const insertProduct = db.prepare(`INSERT INTO Products (${productColumns.join(',')})
    VALUES (${productColumns.map(() => '?').join(',')})
    ON CONFLICT(product_id) DO NOTHING`);
  const insertUser = db.prepare(`INSERT INTO Users (user_id, display_name, data_origin)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name
    WHERE Users.display_name IS NULL OR Users.display_name = ''`);
  const insertRating = db.prepare(`INSERT INTO Ratings (user_id, product_id, rating, timestamp)
    VALUES (?, ?, ?, ?) ON CONFLICT(user_id, product_id) DO NOTHING`);

  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT seed_name FROM Demo_Seed_State WHERE seed_name = ?').get(seedName)) {
      db.exec('COMMIT');
      return { applied: false, inserted: { products: 0, users: 0, ratings: 0 } };
    }

    const inserted = { products: 0, users: 0, ratings: 0 };
    for (const product of source.products) {
      const values = productColumns.map(column => product[column] ?? null);
      inserted.products += insertProduct.run(...values).changes;
    }
    for (const user of source.users) {
      inserted.users += insertUser.run(user.user_id, user.display_name, user.data_origin).changes;
    }
    for (const rating of source.ratings) {
      inserted.ratings += insertRating.run(
        rating.user_id, rating.product_id, Number(rating.rating), rating.timestamp,
      ).changes;
    }
    db.prepare('INSERT INTO Demo_Seed_State (seed_name, applied_at) VALUES (?, ?)')
      .run(seedName, new Date().toISOString());
    db.exec('COMMIT');
    return { applied: true, inserted };
  } catch (error) {
    db.exec('ROLLBACK');
    throw new Error('Không thể nạp bộ dữ liệu demo; toàn bộ transaction đã được hoàn tác.', { cause: error });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  let db;
  try {
    db = openDatabase(readConfig().dbPath);
    const result = seedDemoData(db);
    console.log(JSON.stringify({ mode: result.applied ? 'seeded' : 'already_seeded', ...result.inserted }));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    db?.close();
  }
}
