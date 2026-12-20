import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedStore } from '../services/store.js';

async function main() {
  const { connected, mode } = await connectDB();
  if (!connected) {
    console.error(
      '[Seed] Could not connect to MongoDB. Start MongoDB (e.g. `docker compose up -d`) and retry `npm run seed`.'
    );
    process.exit(1);
  }
  await seedStore({ forceReset: true });
  console.log(`[Seed] Successfully seeded 6 verified students, 6 campus dishes, 3 historical split orders (${mode}).`);
  await disconnectDB();
}

main().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
