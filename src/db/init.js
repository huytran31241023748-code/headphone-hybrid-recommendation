import { openDatabase } from './connection.js';
import { readConfig } from '../config/env.js';
import { seedDemoData } from './seed-demo.js';

const { dbPath } = readConfig();
const db = openDatabase(dbPath);
try {
  const result = seedDemoData(db);
  console.log(`SQLite đã sẵn sàng: ${dbPath}`);
  console.log(JSON.stringify({ mode: result.applied ? 'seeded' : 'already_seeded', ...result.inserted }));
} finally {
  db.close();
}
