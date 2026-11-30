import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'csv-parse/sync';
import { openDatabase } from './connection.js';
import { readConfig } from '../config/env.js';

export function readDataFile(filename) {
  const text = readFileSync(filename, 'utf8').replace(/^\uFEFF/, '');
  if (path.extname(filename).toLowerCase() === '.csv') {
    return parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
  }
  if (path.extname(filename).toLowerCase() === '.json') {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('JSON phải là một mảng các bản ghi.');
    return data;
  }
  throw new Error('Chỉ nhận CSV có hàng tiêu đề hoặc JSON dạng mảng.');
}

const text = (value, field) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Thiếu trường ${field}.`);
  return value.trim();
};
const nullable = (value) => value === undefined || value === null || value === '' ? null : String(value).trim();
const number = (value, field, integer = false) => {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') throw new Error(`Thiếu ${field}.`);
  const result = Number(value);
  if (!Number.isFinite(result) || (integer && !Number.isInteger(result))) throw new Error(`${field} không hợp lệ.`);
  return result;
};

export function importRecords(db, kind, rows) {
  if (!Array.isArray(rows)) throw new Error('Dữ liệu nhập phải là một mảng.');
  const columns = {
    products: ['product_id','name','brand','price_vnd','wear_type','connection','anc','battery_hours','water_resistance','microphone','color','image_url','description','source_url','checked_date','data_origin'],
    users: ['user_id','data_origin'],
    ratings: ['user_id','product_id','rating','timestamp'],
  };
  const tables = { products: 'Products', users: 'Users', ratings: 'Ratings' };
  if (!Object.hasOwn(columns, kind)) throw new Error('kind phải là products, users hoặc ratings.');
  const fields = columns[kind];
  const statement = db.prepare(`INSERT INTO ${tables[kind]} (${fields.join(',')}) VALUES (${fields.map(() => '?').join(',')})`);
  db.exec('BEGIN');
  let rowNumber = 0;
  try {
    for (const row of rows) {
      rowNumber++;
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Bản ghi không hợp lệ.');
      const values = fields.map((field) => {
        const value = row[field];
        if (field === 'battery_hours') return nullable(value) === null ? null : number(value, field);
        if (['water_resistance','image_url','source_url','checked_date'].includes(field)) return nullable(value);
        if (['price_vnd','anc','rating'].includes(field)) return number(value, field, true);
        return text(value, field);
      });
      if (kind === 'products' && !/^HP\d{3,}$/.test(row.product_id)) throw new Error('Sai định dạng product_id.');
      if (kind === 'ratings' && (row.user_id.startsWith('DEMO_') || !/^HP\d{3,}$/.test(row.product_id))) throw new Error('ID demo hoặc mã sản phẩm không hợp lệ.');
      if (kind === 'users' && row.user_id.startsWith('DEMO_')) throw new Error('Không nhập mã kịch bản DEMO_ vào Users.');
      if (kind === 'ratings' && !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(row.timestamp)) throw new Error('timestamp cần định dạng YYYY-MM-DD HH:mm:ss hoặc ISO 8601.');
      statement.run(...values);
    }
    db.exec('COMMIT');
    return rows.length;
  } catch (error) {
    db.exec('ROLLBACK');
    throw new Error(`Không nhập dữ liệu; đã hoàn tác toàn bộ lô. Dòng ${rowNumber}: ${error.message}`, { cause: error });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  let db;
  try {
    const args = process.argv.slice(2);
    const kind = args[args.indexOf('--kind') + 1];
    const file = args[args.indexOf('--file') + 1];
    if (!args.includes('--kind') || !args.includes('--file') || !kind || !file) throw new Error('Dùng: npm run db:import -- --kind products|users|ratings --file đường-dẫn.csv');
    const rows = readDataFile(path.resolve(file));
    db = openDatabase(readConfig().dbPath);
    console.log(`Đã nhập ${importRecords(db, kind, rows)} dòng ${kind}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally { db?.close(); }
}
