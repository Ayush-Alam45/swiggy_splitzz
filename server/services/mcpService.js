import crypto from 'crypto';
import { getRedis } from '../config/redis.js';
import { store } from './store.js';
import { emitEvent } from './events.js';

const MCP_LOG_LIST_KEY = 'mcp:logs';
const MAX_MCP_RING = 100;

function randLatency(min = 24, max = 96) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function recordTrace({ tool, requestId, input, output, status = 'OK', latencyMs }) {
  const entry = {
    id: `mcp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    requestId: requestId || null,
    tool,
    input,
    output,
    latencyMs: latencyMs ?? randLatency(),
    status,
    timestamp: new Date().toISOString(),
  };

  try {
    const redis = getRedis();
    await redis.lpush(MCP_LOG_LIST_KEY, JSON.stringify(entry));
    await redis.ltrim(MCP_LOG_LIST_KEY, 0, MAX_MCP_RING - 1);
  } catch {
    // non-fatal for trace buffer
  }

  await store.appendMcpLog(entry);
  emitEvent('mcp_trace', entry);
  return entry;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const mcpService = {
  async searchDishes({ requestId, campus, query, vegOnly = false, maxBudget = null }) {
    const start = Date.now();
    await sleep(30);
    const dishes = await store.listDishes();
    const q = (query || '').trim().toLowerCase();

    const filtered = dishes.filter((d) => {
      if (vegOnly && !d.veg) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.restaurant.toLowerCase().includes(q) && !d.cuisine.toLowerCase().includes(q)) {
        return false;
      }
      if (maxBudget !== null && d.recommendedMinShare > maxBudget) return false;
      return true;
    });

    const output = {
      campus,
      matchedCount: filtered.length,
      splitFriendlyCount: filtered.filter((d) => d.splitFriendly).length,
      topDishes: filtered.slice(0, 3).map((d) => ({ id: d.id, name: d.name, price: d.price })),
    };

    await recordTrace({
      tool: 'mcp.food.searchDishes',
      requestId,
      input: { campus, query: query || '*', vegOnly, maxBudget },
      output,
      latencyMs: Date.now() - start + randLatency(18, 45),
      status: 'OK',
    });

    return filtered;
  },

  async consolidateAndSplitFees({ requestId, dish, bookerShare, joinerShare }) {
    const start = Date.now();
    await sleep(25);

    const dishPrice = Number(dish.price);
    const gstAndCharges = Math.round(dishPrice * 0.1);
    const deliveryFee = 20;
    const total = dishPrice + gstAndCharges + deliveryFee;

    const clampedBooker = Math.max(1, Math.min(dishPrice - 1, Math.round(Number(bookerShare))));
    const clampedJoiner = dishPrice - clampedBooker;
    const ratio = clampedBooker / dishPrice;

    const bookerGst = Math.round(gstAndCharges * ratio);
    const bookerDelivery = Math.round(deliveryFee * ratio);
    const bookerTotal = clampedBooker + bookerGst + bookerDelivery;

    const joinerGst = gstAndCharges - bookerGst;
    const joinerDelivery = deliveryFee - bookerDelivery;
    const joinerTotal = total - bookerTotal;

    const breakdown = {
      dishPrice,
      gstAndCharges,
      deliveryFee,
      total,
      bookerPercent: Math.round(ratio * 100),
      joinerPercent: 100 - Math.round(ratio * 100),
      extraDeliveryCost: 0,
      singleCartConsolidated: true,
      booker: {
        dishShare: clampedBooker,
        gstShare: bookerGst,
        deliveryShare: bookerDelivery,
        total: bookerTotal,
      },
      joiner: {
        dishShare: clampedJoiner,
        gstShare: joinerGst,
        deliveryShare: joinerDelivery,
        total: joinerTotal,
      },
    };

    await recordTrace({
      tool: 'mcp.groupCart.consolidateAndSplitFees',
      requestId,
      input: { dishId: dish.id, dishPrice, bookerShare: clampedBooker, joinerShare: joinerShare ?? clampedJoiner },
      output: {
        total,
        bookerTotal,
        joinerTotal,
        ratio: `${breakdown.bookerPercent}% / ${breakdown.joinerPercent}%`,
        extraDeliveryCost: 0,
      },
      latencyMs: Date.now() - start + randLatency(15, 38),
      status: 'OK',
    });

    return breakdown;
  },

  async getPaymentOptions({ requestId, userId, amount }) {
    const start = Date.now();
    await sleep(20);
    const options = [
      { id: 'GPay', label: 'Google Pay', handleSuffix: '@okaxis', fastTrack: true },
      { id: 'PhonePe', label: 'PhonePe', handleSuffix: '@ybl', fastTrack: true },
      { id: 'Paytm', label: 'Paytm UPI', handleSuffix: '@paytm', fastTrack: false },
    ];

    await recordTrace({
      tool: 'mcp.upi.getPaymentOptions',
      requestId,
      input: { userId, amount, mode: 'PAY_FIRST_PREAUTH' },
      output: { providers: options.map((o) => o.id), escrowHoldEnabled: true },
      latencyMs: Date.now() - start + randLatency(12, 32),
      status: 'OK',
    });

    return options;
  },

  async checkPaymentStatus({ requestId, role, userId, amount, upiApp, idempotencyKey, simulateFailure = false }) {
    const start = Date.now();
    await sleep(60);

    if (simulateFailure) {
      const output = {
        status: 'FAILED',
        reason: 'UPI_DECLINED_INSUFFICIENT_FUNDS',
        upiApp,
        idempotencyKey,
        refundTriggered: true,
      };
      await recordTrace({
        tool: 'mcp.upi.checkPaymentStatus',
        requestId,
        input: { role, userId, amount, upiApp, idempotencyKey, simulateFailure: true },
        output,
        latencyMs: Date.now() - start + randLatency(35, 70),
        status: 'ERROR',
      });
      return output;
    }

    const upiRef = `UPI${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 899)}`;
    const output = {
      status: 'SUCCESS',
      upiRef,
      upiApp,
      amount,
      idempotencyKey,
      capturedAt: new Date().toISOString(),
    };

    await recordTrace({
      tool: 'mcp.upi.checkPaymentStatus',
      requestId,
      input: { role, userId, amount, upiApp, idempotencyKey },
      output,
      latencyMs: Date.now() - start + randLatency(28, 65),
      status: 'OK',
    });

    return output;
  },

  async confirmOrderIdempotent({ requestId, idempotencyKey, restaurant, totalAmount, pickupPoint }) {
    const start = Date.now();
    await sleep(50);

    const redis = getRedis();
    const cachedRef = await redis.get(idempotencyKey);
    if (cachedRef) {
      const parsed = JSON.parse(cachedRef);
      await recordTrace({
        tool: 'mcp.order.confirmOrderIdempotent',
        requestId,
        input: { idempotencyKey, totalAmount, replayCheck: true },
        output: { ...parsed, deduplicated: true },
        latencyMs: Date.now() - start + 8,
        status: 'WARN',
      });
      return { ...parsed, deduplicated: true };
    }

    const swiggyOrderRef = `SWG-${Math.floor(100000 + Math.random() * 899999)}`;
    const result = {
      swiggyOrderRef,
      restaurant,
      totalAmount,
      pickupPoint,
      orderCount: 1,
      singleDrop: true,
      confirmedAt: new Date().toISOString(),
      deduplicated: false,
    };

    await redis.set(idempotencyKey, JSON.stringify(result), 'EX', 3600);

    await recordTrace({
      tool: 'mcp.order.confirmOrderIdempotent',
      requestId,
      input: { idempotencyKey, restaurant, totalAmount, pickupPoint },
      output: result,
      latencyMs: Date.now() - start + randLatency(40, 88),
      status: 'OK',
    });

    return result;
  },

  async assignSingleDropAndOTP({ requestId, orderId, pickupPoint, bookerId, joinerId }) {
    const start = Date.now();
    await sleep(35);

    // Deterministic demo-friendly OTPs when first active split matches Aarav & Priya so recordings are crisp
    const isDemoPair = bookerId === 'stu_aarav' && joinerId === 'stu_priya';
    const otpA = isDemoPair ? '4821' : String(Math.floor(1000 + Math.random() * 8999));
    const otpB = isDemoPair ? '7390' : String(Math.floor(1000 + Math.random() * 8999));

    const otpTtl = Number(process.env.OTP_TTL_SECONDS || 1800);
    const redis = getRedis();
    await redis.set(`otp:${orderId}:booker`, JSON.stringify({ otp: otpA, verified: false, userId: bookerId }), 'EX', otpTtl);
    await redis.set(`otp:${orderId}:joiner`, JSON.stringify({ otp: otpB, verified: false, userId: joinerId }), 'EX', otpTtl);

    const rider = {
      name: 'Ravi Kumar',
      vehicle: 'TVS iQube Electric • KA-01-EQ-4418',
      maskedPhone: '+91 80XXXX1192',
      etaMins: 19,
    };

    const output = {
      orderId,
      riderName: rider.name,
      dropCount: 1,
      pickupPoint,
      extraDeliveryCost: 0,
      otpIssued: { booker: '****', joiner: '****' },
      otpTtlSeconds: otpTtl,
    };

    await recordTrace({
      tool: 'mcp.delivery.assignSingleDropAndOTP',
      requestId,
      input: { orderId, pickupPoint, participants: 2 },
      output,
      latencyMs: Date.now() - start + randLatency(22, 54),
      status: 'OK',
    });

    return { rider, otpA, otpB, otpTtl };
  },

  async getLogs({ requestId = null, limit = 80 } = {}) {
    try {
      const redis = getRedis();
      const raw = await redis.lrange(MCP_LOG_LIST_KEY, 0, limit - 1);
      if (raw && raw.length > 0) {
        const parsed = raw
          .map((item) => {
            try {
              return JSON.parse(item);
            } catch {
              return null;
            }
          })
          .filter(Boolean);
        const filtered = requestId ? parsed.filter((l) => l.requestId === requestId) : parsed;
        if (filtered.length > 0 || requestId) return filtered.slice(0, limit);
      }
    } catch {
      // fall through to persistent store
    }
    return store.listMcpLogs({ requestId, limit });
  },
};
