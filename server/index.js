import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB, getDbMode } from './config/db.js';
import { connectRedis, getRedisMode } from './config/redis.js';
import { seedStore } from './services/store.js';
import apiRouter from './routes/api.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const PORT = Number(process.env.PORT || 5000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

app.use(
  cors({
    origin: [CLIENT_ORIGIN, 'http://127.0.0.1:5173', 'http://localhost:5174'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  if (!req.path.startsWith('/api/events')) {
    const started = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - started;
      if (req.path !== '/api/health') {
        console.log(`[HTTP] ${req.method} ${req.originalUrl} → ${res.statusCode} (${ms}ms)`);
      }
    });
  }
  next();
});

app.use('/api', apiRouter);
app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  await connectDB();
  await connectRedis();
  await seedStore({ forceReset: false });

  app.listen(PORT, () => {
    console.log('');
    console.log('====================================================');
    console.log('  Swiggy Splitz API (Team Zestack) is running');
    console.log(`  URL:   http://localhost:${PORT}/api/health`);
    console.log(`  DB:    ${getDbMode()}`);
    console.log(`  Redis: ${getRedisMode()}`);
    console.log('====================================================');
    console.log('');
  });
}

start().catch((err) => {
  console.error('[Startup Failed]', err);
  process.exit(1);
});
