import mongoose from 'mongoose';

let mongoConnected = false;
let mongoMode = 'memory';

export async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/swiggy_splitz';

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2200,
      connectTimeoutMS: 2200,
    });
    mongoConnected = true;
    mongoMode = 'mongodb';
    console.log(`[DB] Connected to MongoDB at ${uri}`);
  } catch (err) {
    mongoConnected = false;
    mongoMode = 'memory';
    console.warn(
      `[DB] MongoDB unavailable (${err.message}). Running with in-memory Mongo-compatible store.`
    );
  }

  return { connected: mongoConnected, mode: mongoMode };
}

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export function getDbMode() {
  return isMongoConnected() ? 'mongodb' : 'memory';
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  mongoConnected = false;
}
