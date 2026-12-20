import Redis from 'ioredis';

/**
 * In-memory Redis-compatible adapter used automatically when a live Redis
 * server is not running (e.g., local demo without Docker).
 * Supports TTL expiry, NX locks, sorted sets, and capped ring-buffer lists.
 */
class MemoryRedisAdapter {
  constructor() {
    this.strings = new Map(); // key -> { value, expiresAt }
    this.lists = new Map(); // key -> { items: [], expiresAt }
    this.zsets = new Map(); // key -> { members: Map<member, score>, expiresAt }
  }

  _isExpired(entry) {
    return entry && entry.expiresAt !== null && Date.now() >= entry.expiresAt;
  }

  _pruneKey(key) {
    const s = this.strings.get(key);
    if (s && this._isExpired(s)) this.strings.delete(key);
    const l = this.lists.get(key);
    if (l && this._isExpired(l)) this.lists.delete(key);
    const z = this.zsets.get(key);
    if (z && this._isExpired(z)) this.zsets.delete(key);
  }

  async get(key) {
    this._pruneKey(key);
    const entry = this.strings.get(key);
    return entry ? entry.value : null;
  }

  async set(key, value, ...args) {
    this._pruneKey(key);
    let nx = false;
    let ex = null;
    for (let i = 0; i < args.length; i += 1) {
      const token = String(args[i]).toUpperCase();
      if (token === 'NX') nx = true;
      if (token === 'EX' && args[i + 1] !== undefined) {
        ex = Number(args[i + 1]);
        i += 1;
      }
    }

    if (nx && this.strings.has(key)) return null;

    this.strings.set(key, {
      value: String(value),
      expiresAt: ex ? Date.now() + ex * 1000 : null,
    });
    return 'OK';
  }

  async del(...keys) {
    let removed = 0;
    for (const key of keys) {
      if (this.strings.delete(key)) removed += 1;
      if (this.lists.delete(key)) removed += 1;
      if (this.zsets.delete(key)) removed += 1;
    }
    return removed;
  }

  async exists(key) {
    this._pruneKey(key);
    return this.strings.has(key) || this.lists.has(key) || this.zsets.has(key) ? 1 : 0;
  }

  async expire(key, seconds) {
    this._pruneKey(key);
    const expiresAt = Date.now() + Number(seconds) * 1000;
    const entry = this.strings.get(key) || this.lists.get(key) || this.zsets.get(key);
    if (!entry) return 0;
    entry.expiresAt = expiresAt;
    return 1;
  }

  async ttl(key) {
    this._pruneKey(key);
    const entry = this.strings.get(key) || this.lists.get(key) || this.zsets.get(key);
    if (!entry) return -2;
    if (entry.expiresAt === null) return -1;
    return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
  }

  async keys(pattern = '*') {
    const allKeys = new Set([
      ...this.strings.keys(),
      ...this.lists.keys(),
      ...this.zsets.keys(),
    ]);
    for (const k of allKeys) this._pruneKey(k);
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const regex = new RegExp(`^${escaped}$`);
    return [...allKeys].filter((k) => {
      const present = this.strings.has(k) || this.lists.has(k) || this.zsets.has(k);
      return present && regex.test(k);
    });
  }

  async lpush(key, ...values) {
    this._pruneKey(key);
    if (!this.lists.has(key)) {
      this.lists.set(key, { items: [], expiresAt: null });
    }
    const entry = this.lists.get(key);
    for (const v of values) {
      entry.items.unshift(String(v));
    }
    return entry.items.length;
  }

  async ltrim(key, start, stop) {
    this._pruneKey(key);
    const entry = this.lists.get(key);
    if (!entry) return 'OK';
    const end = stop < 0 ? entry.items.length + stop + 1 : stop + 1;
    entry.items = entry.items.slice(Math.max(0, start), end);
    return 'OK';
  }

  async lrange(key, start, stop) {
    this._pruneKey(key);
    const entry = this.lists.get(key);
    if (!entry) return [];
    const end = stop < 0 ? entry.items.length + stop + 1 : stop + 1;
    return entry.items.slice(Math.max(0, start), end);
  }

  async zadd(key, score, member) {
    this._pruneKey(key);
    if (!this.zsets.has(key)) {
      this.zsets.set(key, { members: new Map(), expiresAt: null });
    }
    const entry = this.zsets.get(key);
    entry.members.set(String(member), Number(score));
    return 1;
  }

  async zrevrange(key, start, stop, withScores = false) {
    this._pruneKey(key);
    const entry = this.zsets.get(key);
    if (!entry) return [];
    const sorted = [...entry.members.entries()].sort((a, b) => b[1] - a[1]);
    const end = stop < 0 ? sorted.length + stop + 1 : stop + 1;
    const slice = sorted.slice(Math.max(0, start), end);
    if (String(withScores).toUpperCase() === 'WITHSCORES') {
      return slice.flatMap(([m, s]) => [m, String(s)]);
    }
    return slice.map(([m]) => m);
  }

  async flushdb() {
    this.strings.clear();
    this.lists.clear();
    this.zsets.clear();
    return 'OK';
  }

  async quit() {
    return 'OK';
  }
}

let client = null;
let redisMode = 'memory';

export async function connectRedis() {
  const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  const candidate = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 1500,
    retryStrategy: () => null,
    enableOfflineQueue: false,
  });

  // Prevent unhandled error noise when Redis is absent locally
  candidate.on('error', () => {});

  try {
    await candidate.connect();
    await candidate.ping();
    client = candidate;
    redisMode = 'redis';
    console.log(`[Redis] Connected to Redis at ${url}`);
  } catch (err) {
    try {
      candidate.disconnect();
    } catch {
      // ignore disconnect cleanup error
    }
    client = new MemoryRedisAdapter();
    redisMode = 'memory';
    console.warn(
      `[Redis] Redis unavailable (${err.message}). Running with Redis-compatible in-memory adapter.`
    );
  }

  return { client, mode: redisMode };
}

export function getRedis() {
  if (!client) {
    client = new MemoryRedisAdapter();
  }
  return client;
}

export function getRedisMode() {
  return redisMode;
}

export async function getActiveRedisLocks() {
  const redis = getRedis();
  const patterns = ['split:lock:*', 'joiner:lock:*', 'idem:*', 'otp:*', 'grace:*'];
  const entries = [];

  for (const pattern of patterns) {
    const keys = await redis.keys(pattern);
    for (const key of keys) {
      const [ttl, raw] = await Promise.all([redis.ttl(key), redis.get(key)]);
      if (ttl === -2) continue;
      let parsed = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // leave plain string
      }
      const category = key.startsWith('split:lock:')
        ? 'SPLIT_LOCK'
        : key.startsWith('joiner:lock:')
        ? 'JOINER_LOCK'
        : key.startsWith('idem:')
        ? 'IDEMPOTENCY'
        : key.startsWith('grace:')
        ? 'GRACE_TIMER'
        : 'OTP_STATE';
      entries.push({ key, ttl, category, value: parsed });
    }
  }

  return entries.sort((a, b) => a.ttl - b.ttl);
}
