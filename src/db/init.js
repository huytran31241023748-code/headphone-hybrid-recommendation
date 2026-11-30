import { openDatabase } from './connection.js';
import { readConfig } from '../config/env.js';

const { dbPath } = readConfig();
const db = openDatabase(dbPath);
console.log(`SQLite đã sẵn sàng: ${dbPath}`);
console.log('Khởi tạo chỉ tạo bảng; không thêm sản phẩm, tài khoản hoặc đánh giá.');
db.close();
