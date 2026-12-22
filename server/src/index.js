import http from 'node:http';
import config from './config/index.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSocket } from './socket.js';
import { startReleaseJob } from './jobs/releaseExpired.js';

async function main() {
  await connectDB();
  const server = http.createServer(createApp());
  initSocket(server);
  startReleaseJob();
  server.listen(config.port, () => {
    console.log(`EventPass працює: http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error('Не вдалося запустити сервер:', err.message);
  console.error('Перевірте MONGODB_URI у файлі server/.env');
  process.exit(1);
});
