import { createApp } from './app.js';
import { readConfig } from './config/env.js';
import { openDatabase } from './db/connection.js';
import { seedDemoData } from './db/seed-demo.js';

const config = readConfig();
const db = openDatabase(config.dbPath);
try {
  const result = seedDemoData(db);
  if (result.applied) {
    console.log(`Dữ liệu demo đã nạp: ${result.inserted.products} sản phẩm, ${result.inserted.users} hồ sơ, ${result.inserted.ratings} đánh giá.`);
  }
} catch (error) {
  db.close();
  throw error;
}
const app = createApp({ db, config });
const server = app.listen(config.port, config.host, () => {
  console.log(`Website: http://${config.host}:${config.port}`);
  console.log('Tài khoản, đánh giá và lịch sử hoạt động; gợi ý đang phát triển.');
});
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? 'Cổng đang được sử dụng. Đổi PORT trong .env.' : error.message);
  app.locals.db.close();
  process.exitCode = 1;
});
function shutdown() {
  server.close(() => { app.locals.db.close(); });
  server.closeIdleConnections();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
