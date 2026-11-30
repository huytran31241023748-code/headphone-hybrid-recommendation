import { createApp } from './app.js';
import { readConfig } from './config/env.js';

const config = readConfig();
const app = createApp({ config });
const server = app.listen(config.port, config.host, () => {
  console.log(`Website: http://${config.host}:${config.port}`);
  console.log('Bộ khung: danh mục đọc SQLite; xác thực, đánh giá và thuật toán chưa triển khai.');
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
