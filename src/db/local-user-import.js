import { randomUUID } from 'node:crypto';
import { hashPassword } from '../utils/passwords.js';

const USER_COLUMNS = ['user_id', 'user_name', 'email', 'password'];
const RATING_COLUMNS = ['user_id', 'product_id', 'rating', 'timestamp'];
const PRODUCT_COLUMNS = [
  'product_id', 'name', 'brand', 'price_vnd', 'wear_type', 'connection', 'anc',
  'battery_hours', 'water_resistance', 'microphone', 'color', 'image_url',
  'description', 'source_url', 'checked_date', 'data_origin',
];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const productIdPattern = /^HP\d{3,}$/;
const demoUserPattern = /^DEMO_/i;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function numericValue(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return Number(value);
  return Number.NaN;
}

function addIssue(issues, category) {
  issues[category] = (issues[category] ?? 0) + 1;
}

function hasImportSchema(db) {
  const required = {
    Users: ['user_id', 'data_origin'],
    Accounts: ['account_id', 'email', 'password_hash', 'full_name', 'created_at'],
    User_Account_Mapping: ['account_id', 'user_id'],
    Products: ['product_id'],
    Ratings: ['user_id', 'product_id', 'rating', 'timestamp'],
  };
  try {
    return Object.entries(required).every(([table, columns]) => {
      const available = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name));
      return columns.every((column) => available.has(column));
    });
  } catch {
    return false;
  }
}

function validTimestamp(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day
      || hour > 23 || minute > 59 || second > 59) return false;
  if (zone && zone !== 'Z') {
    const [offsetHour, offsetMinute] = zone.slice(1).split(':').map(Number);
    if (offsetHour > 23 || offsetMinute > 59) return false;
  }
  return Number.isFinite(Date.parse(value.replace(' ', 'T')));
}

function databaseHas(db, issues, sql, ...values) {
  try {
    return Boolean(db.prepare(sql).get(...values));
  } catch {
    addIssue(issues, 'database_schema_unavailable');
    return false;
  }
}

function inspectProducts(db, rows, issues, schemaAvailable) {
  const products = [];
  const productIds = new Set();
  if (!Array.isArray(rows)) {
    addIssue(issues, 'invalid_products_file');
    return { products, productIds };
  }

  for (const row of rows) {
    if (!isRecord(row)) {
      addIssue(issues, 'invalid_product_record');
      continue;
    }

    const productId = cleanText(row.product_id);
    const name = cleanText(row.name);
    const brand = cleanText(row.brand);
    const price = numericValue(row.price_vnd);
    const wearType = cleanText(row.wear_type);
    const connection = cleanText(row.connection);
    const anc = numericValue(row.anc);
    const battery = row.battery_hours === null || row.battery_hours === '' ? null
      : numericValue(row.battery_hours);
    const waterResistance = row.water_resistance == null || row.water_resistance === ''
      ? null : cleanText(row.water_resistance);
    const microphone = cleanText(row.microphone);
    const color = cleanText(row.color);
    const imageUrl = row.image_url == null || row.image_url === '' ? null : cleanText(row.image_url);
    const description = cleanText(row.description);
    const sourceUrl = row.source_url == null || row.source_url === '' ? null : cleanText(row.source_url);
    const checkedDate = row.checked_date == null || row.checked_date === '' ? null : cleanText(row.checked_date);
    const dataOrigin = cleanText(row.data_origin);

    const valid = productIdPattern.test(productId)
      && name.length > 0 && brand.length > 0
      && Number.isInteger(price) && price >= 0
      && ['In-ear', 'On-ear', 'Over-ear'].includes(wearType)
      && ['Bluetooth', 'Wired', 'Both'].includes(connection)
      && Number.isInteger(anc) && [0, 1].includes(anc)
      && (battery === null || (Number.isFinite(battery) && battery >= 0))
      && (waterResistance === null || waterResistance.length > 0)
      && ['Có', 'Không', 'Unknown'].includes(microphone)
      && color.length > 0 && description.length > 0
      && (imageUrl === null || imageUrl.startsWith('/assets/images/')
        || /^https?:\/\/\S+$/i.test(imageUrl))
      && (sourceUrl === null || /^https?:\/\/\S+$/i.test(sourceUrl))
      && (checkedDate === null || /^\d{4}-\d{2}-\d{2}$/.test(checkedDate))
      && dataOrigin === 'simulated';
    if (!valid) addIssue(issues, 'invalid_product_record');

    if (productId) {
      if (productIds.has(productId)) addIssue(issues, 'duplicate_product_id');
      productIds.add(productId);
      if (schemaAvailable && databaseHas(db, issues,
        'SELECT product_id FROM Products WHERE product_id = ?', productId)) {
        addIssue(issues, 'existing_product');
      }
    }
    if (valid) {
      products.push({
        productId, name, brand, price, wearType, connection, anc, battery,
        waterResistance, microphone, color, imageUrl, description, sourceUrl,
        checkedDate, dataOrigin,
      });
    }
  }
  return { products, productIds };
}

function inspectBatch(db, userRows, ratingRows, productRows = []) {
  const issues = Object.create(null);
  const users = [];
  const ratings = [];
  const products = [];
  const seenUserIds = new Set();
  const seenEmails = new Set();
  const seenRatingPairs = new Set();
  const batchUserIds = new Set();
  const existingProfiles = new Set();

  if (!Array.isArray(userRows)) addIssue(issues, 'invalid_users_file');
  if (!Array.isArray(ratingRows)) addIssue(issues, 'invalid_ratings_file');
  if (!Array.isArray(userRows)) userRows = [];
  if (!Array.isArray(ratingRows)) ratingRows = [];
  const schemaAvailable = hasImportSchema(db);
  if (!schemaAvailable) {
    addIssue(issues, 'database_schema_unavailable');
    const issueCounts = Object.fromEntries(Object.entries(issues).sort(([a], [b]) => a.localeCompare(b)));
    return {
      inputCounts: {
        products: Array.isArray(productRows) ? productRows.length : 0,
        users: userRows.length,
        ratings: ratingRows.length,
      },
      wouldImport: { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 },
      issueCounts,
      issueTotal: Object.values(issueCounts).reduce((sum, count) => sum + count, 0),
      products,
      users,
      ratings,
    };
  }
  const inspectedProducts = inspectProducts(db, productRows, issues, schemaAvailable);
  products.push(...inspectedProducts.products);

  for (const row of userRows) {
    if (!isRecord(row)) {
      addIssue(issues, 'invalid_user_record');
      continue;
    }
    const userId = cleanText(row.user_id);
    const fullName = cleanText(row.user_name);
    const email = cleanText(row.email);
    const password = row.password;
    let valid = true;
    if (!userId || demoUserPattern.test(userId)) { addIssue(issues, 'invalid_user_id'); valid = false; }
    if (!fullName || fullName.length > 100) { addIssue(issues, 'invalid_user_name'); valid = false; }
    if (!email || email.length > 254 || !emailPattern.test(email)) { addIssue(issues, 'invalid_email'); valid = false; }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      addIssue(issues, 'invalid_password'); valid = false;
    }
    const normalizedEmail = email.toLowerCase();
    if (userId && seenUserIds.has(userId)) { addIssue(issues, 'duplicate_user_id'); valid = false; }
    if (userId) seenUserIds.add(userId);
    if (email && seenEmails.has(normalizedEmail)) { addIssue(issues, 'duplicate_email'); valid = false; }
    if (email) seenEmails.add(normalizedEmail);
    if (schemaAvailable && userId && databaseHas(db, issues, 'SELECT user_id FROM Users WHERE user_id = ?', userId)) {
      existingProfiles.add(userId);
    }
    if (schemaAvailable && userId && databaseHas(db, issues, 'SELECT account_id FROM User_Account_Mapping WHERE user_id = ?', userId)) {
      addIssue(issues, 'existing_user_mapping'); valid = false;
    }
    if (schemaAvailable && email && databaseHas(db, issues, 'SELECT account_id FROM Accounts WHERE email = ? COLLATE NOCASE', normalizedEmail)) {
      addIssue(issues, 'existing_account_email'); valid = false;
    }
    if (valid) {
      users.push({ userId, fullName, email: normalizedEmail, password, profileExists: existingProfiles.has(userId) });
      batchUserIds.add(userId);
    }
  }

  for (const row of ratingRows) {
    if (!isRecord(row)) {
      addIssue(issues, 'invalid_rating_record');
      continue;
    }
    const userId = cleanText(row.user_id);
    const productId = cleanText(row.product_id);
    const rating = typeof row.rating === 'number' ? row.rating : Number(row.rating);
    const timestamp = cleanText(row.timestamp);
    let valid = true;
    if (!userId || (!batchUserIds.has(userId)
        && schemaAvailable
        && !databaseHas(db, issues, 'SELECT user_id FROM Users WHERE user_id = ?', userId))) {
      addIssue(issues, 'unknown_rating_user'); valid = false;
    }
    if (!productIdPattern.test(productId)
        || (!inspectedProducts.productIds.has(productId)
          && (!schemaAvailable || !databaseHas(
            db, issues, 'SELECT product_id FROM Products WHERE product_id = ?', productId,
          )))) {
      addIssue(issues, 'unknown_product'); valid = false;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      addIssue(issues, 'invalid_rating_value'); valid = false;
    }
    if (!validTimestamp(timestamp)) { addIssue(issues, 'invalid_timestamp'); valid = false; }
    const pair = `${userId}\u0000${productId}`;
    if (userId && productId && seenRatingPairs.has(pair)) {
      addIssue(issues, 'duplicate_rating_pair'); valid = false;
    }
    if (userId && productId) seenRatingPairs.add(pair);
    if (schemaAvailable && userId && productId && databaseHas(
      db, issues, 'SELECT user_id FROM Ratings WHERE user_id = ? AND product_id = ?', userId, productId,
    )) {
      addIssue(issues, 'existing_rating_pair'); valid = false;
    }
    if (valid) ratings.push({ userId, productId, rating, timestamp });
  }

  const issueCounts = Object.fromEntries(Object.entries(issues).sort(([a], [b]) => a.localeCompare(b)));
  const issueTotal = Object.values(issueCounts).reduce((sum, count) => sum + count, 0);
  return {
    inputCounts: {
      products: Array.isArray(productRows) ? productRows.length : 0,
      users: userRows.length,
      ratings: ratingRows.length,
    },
    wouldImport: issueTotal === 0
      ? {
        products: products.length,
        users: users.filter((user) => !user.profileExists).length,
        accounts: users.length,
        mappings: users.length,
        ratings: ratings.length,
      }
      : { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 },
    issueCounts,
    issueTotal,
    products,
    users,
    ratings,
  };
}

export function summarizeLocalImport(db, { users, ratings, products = [] }) {
  const result = inspectBatch(db, users, ratings, products);
  return {
    inputCounts: result.inputCounts,
    wouldImport: result.wouldImport,
    issueCounts: result.issueCounts,
    issueTotal: result.issueTotal,
  };
}

export async function importLocalUsersAndRatings(
  db, { users, ratings, products = [] }, { passwordHasher = hashPassword } = {},
) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const plan = inspectBatch(db, users, ratings, products);
    if (plan.issueTotal) {
      db.exec('ROLLBACK');
      return {
        inputCounts: plan.inputCounts,
        wouldImport: { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 },
        issueCounts: plan.issueCounts,
        issueTotal: plan.issueTotal,
      };
    }

    const insertProduct = db.prepare(`INSERT INTO Products (${PRODUCT_COLUMNS.join(',')})
      VALUES (${PRODUCT_COLUMNS.map(() => '?').join(',')})`);
    const insertUser = db.prepare(`INSERT INTO Users (user_id, data_origin)
      SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM Users WHERE user_id = ?)`);
    const insertAccount = db.prepare(`INSERT INTO Accounts
      (account_id, email, password_hash, full_name, created_at) VALUES (?, ?, ?, ?, ?)`);
    const insertMapping = db.prepare('INSERT INTO User_Account_Mapping (account_id, user_id) VALUES (?, ?)');
    const insertRating = db.prepare('INSERT INTO Ratings (user_id, product_id, rating, timestamp) VALUES (?, ?, ?, ?)');
    for (const product of plan.products) {
      insertProduct.run(
        product.productId, product.name, product.brand, product.price, product.wearType,
        product.connection, product.anc, product.battery, product.waterResistance,
        product.microphone, product.color, product.imageUrl, product.description,
        product.sourceUrl, product.checkedDate, product.dataOrigin,
      );
    }
    for (const user of plan.users) {
      const passwordHash = await passwordHasher(user.password);
      const accountId = `ACC_${randomUUID()}`;
      if (!user.profileExists) insertUser.run(user.userId, 'simulated', user.userId);
      insertAccount.run(accountId, user.email, passwordHash, user.fullName, new Date().toISOString());
      insertMapping.run(accountId, user.userId);
    }
    for (const rating of plan.ratings) {
      insertRating.run(rating.userId, rating.productId, rating.rating, rating.timestamp);
    }
    db.exec('COMMIT');
    return {
      inputCounts: plan.inputCounts,
      wouldImport: {
        products: plan.products.length,
        users: plan.users.filter((user) => !user.profileExists).length,
        accounts: plan.users.length,
        mappings: plan.users.length,
        ratings: plan.ratings.length,
      },
      issueCounts: {},
      issueTotal: 0,
    };
  } catch {
    try { db.exec('ROLLBACK'); } catch {}
    return {
      inputCounts: {
        products: Array.isArray(products) ? products.length : 0,
        users: Array.isArray(users) ? users.length : 0,
        ratings: Array.isArray(ratings) ? ratings.length : 0,
      },
      wouldImport: { products: 0, users: 0, accounts: 0, mappings: 0, ratings: 0 },
      issueCounts: { import_failed: 1 },
      issueTotal: 1,
    };
  }
}

export const localImportColumns = Object.freeze({ users: USER_COLUMNS, ratings: RATING_COLUMNS });
