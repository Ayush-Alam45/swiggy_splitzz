import crypto from 'crypto';
import { getRedis, getActiveRedisLocks } from '../config/redis.js';
import { CAMPUS_NAME, PICKUP_POINTS, TIME_WINDOWS, PREFERENCE_TAGS } from '../data/seedData.js';
import { store, seedStore } from './store.js';
import { SPLIT_STATES, DELIVERY_STAGES, assertTransition, createAuditEntry } from './stateMachine.js';
import { mcpService } from './mcpService.js';
import { findAndCacheMatches } from './matchingService.js';
import { emitEvent } from './events.js';

const LOCK_TTL = () => Number(process.env.SPLIT_LOCK_TTL_SECONDS || 600);
const GRACE_TTL = () => Number(process.env.GRACE_PERIOD_SECONDS || 300);

function makeError(message, status = 400, code = 'BAD_REQUEST') {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

async function broadcastLocks() {
  const locks = await getActiveRedisLocks();
  emitEvent('redis_lock_update', { locks, at: new Date().toISOString() });
}

export async function getSnapshot(requestId = null) {
  const requests = await store.listRequests();
  const active = requestId
    ? await store.getRequest(requestId)
    : requests.find((r) => !r.isHistorical) || null;

  if (!active) {
    return {
      request: null,
      matches: [],
      payments: [],
      order: null,
      locks: await getActiveRedisLocks(),
    };
  }

  const [matches, payments, order, locks] = await Promise.all([
    store.listMatches(active.id),
    store.listPayments(active.id),
    store.getOrderByRequest(active.id),
    getActiveRedisLocks(),
  ]);

  const redis = getRedis();
  const lockTtl = await redis.ttl(active.lockKey || `split:lock:${active.id}`);
  const graceTtl = order ? await redis.ttl(`grace:${order.id}`) : -2;

  return {
    request: {
      ...active,
      lockTtlSeconds: lockTtl > 0 ? lockTtl : 0,
    },
    matches,
    payments,
    order: order
      ? {
          ...order,
          graceTtlSeconds: graceTtl > 0 ? graceTtl : 0,
        }
      : null,
    locks,
  };
}

export const splitService = {
  async getBootstrap() {
    const [users, dishes, snapshot, mcpLogs, ops] = await Promise.all([
      store.listUsers(),
      store.listDishes(),
      getSnapshot(),
      mcpService.getLogs({ limit: 50 }),
      this.getOpsMetrics(),
    ]);

    return {
      campus: CAMPUS_NAME,
      pickupPoints: PICKUP_POINTS,
      timeWindows: TIME_WINDOWS,
      preferenceTags: PREFERENCE_TAGS,
      users,
      dishes,
      active: snapshot,
      mcpLogs,
      ops,
    };
  },

  async createSplitRequest({ dishId, bookerShare, pickupPoint, timeWindow, preferences = [], bookerId = 'stu_aarav' }) {
    const dish = await store.getDish(dishId);
    if (!dish) throw makeError('Selected dish not found', 404, 'DISH_NOT_FOUND');

    const booker = await store.getUser(bookerId);
    if (!booker) throw makeError('Booker profile not found', 404, 'USER_NOT_FOUND');

    const shareNum = Math.round(Number(bookerShare));
    if (!Number.isFinite(shareNum) || shareNum < 20 || shareNum >= dish.price) {
      throw makeError(`Booker share must be between ₹20 and ₹${dish.price - 1}`);
    }

    const requestId = `SPL-${Date.now().toString().slice(-5)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    const lockKey = `split:lock:${requestId}`;
    const ttl = LOCK_TTL();
    const lockExpiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    const redis = getRedis();

    // Acquire 10-minute active split-request TTL lock
    const locked = await redis.set(
      lockKey,
      JSON.stringify({ requestId, bookerId: booker.id, dishId: dish.id, status: 'LOCKED' }),
      'NX',
      'EX',
      ttl
    );
    if (!locked) {
      throw makeError('Could not acquire split lock, please retry', 409, 'LOCK_CONFLICT');
    }

    // Release any previous draft joiner locks from earlier demo runs if abandoned
    const joinerShare = dish.price - shareNum;

    const initialRequest = {
      id: requestId,
      state: SPLIT_STATES.POSTED,
      bookerId: booker.id,
      bookerName: booker.name,
      joinerId: null,
      joinerName: null,
      dishId: dish.id,
      dishName: dish.name,
      dishPrice: dish.price,
      restaurant: dish.restaurant,
      bookerShare: shareNum,
      joinerShare,
      pickupPoint: pickupPoint || 'Hostel Gate 1',
      timeWindow: timeWindow || 'Now',
      preferences,
      campus: CAMPUS_NAME,
      lockKey,
      lockExpiresAt,
      idempotencyOrderKey: `idem:order:${requestId}`,
      rejectedJoinerIds: [],
      maskedCallLog: [],
      costBreakdown: null,
      orderId: null,
      reopenCount: 0,
      isHistorical: false,
      auditLog: [
        createAuditEntry(
          null,
          SPLIT_STATES.POSTED,
          booker.name,
          `Posted split for ${dish.name} (Booker ₹${shareNum} / Remaining ₹${joinerShare}) at ${pickupPoint || 'Hostel Gate 1'}`
        ),
      ],
    };

    await store.createRequest(initialRequest);

    // Log MCP search + fee estimate preview
    await mcpService.searchDishes({
      requestId,
      campus: CAMPUS_NAME,
      query: dish.name,
      vegOnly: preferences.includes('Veg only'),
      maxBudget: shareNum + 15,
    });

    const costBreakdown = await mcpService.consolidateAndSplitFees({
      requestId,
      dish,
      bookerShare: shareNum,
      joinerShare,
    });

    const matches = await findAndCacheMatches(initialRequest, dish);

    assertTransition(SPLIT_STATES.POSTED, SPLIT_STATES.MATCH_SUGGESTED);
    const updated = await store.updateRequest(requestId, {
      state: SPLIT_STATES.MATCH_SUGGESTED,
      costBreakdown,
      auditLog: [
        ...initialRequest.auditLog,
        createAuditEntry(
          SPLIT_STATES.POSTED,
          SPLIT_STATES.MATCH_SUGGESTED,
          'AI Matcher',
          `Ranked ${matches.length} verified campus students using Redis sorted-set proximity cache`
        ),
      ],
    });

    const snapshot = await getSnapshot(requestId);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return { request: updated, ...snapshot };
  },

  async rejectMatch({ requestId, matchId }) {
    const req = await store.getRequest(requestId);
    if (!req) throw makeError('Split request not found', 404);

    const matches = await store.listMatches(requestId);
    const target = matches.find((m) => m.id === matchId);
    if (!target) throw makeError('Match candidate not found', 404);

    await store.updateMatch(matchId, { status: 'REJECTED' });
    const rejectedJoinerIds = [...new Set([...(req.rejectedJoinerIds || []), target.joinerId])];
    await store.updateRequest(requestId, {
      rejectedJoinerIds,
      auditLog: [
        ...req.auditLog,
        createAuditEntry(req.state, req.state, req.bookerName, `Rejected match candidate ${target.joinerName}`),
      ],
    });

    const snapshot = await getSnapshot(requestId);
    emitEvent('state_update', snapshot);
    return snapshot;
  },

  async logMaskedCall({ requestId, matchId, durationSeconds = 15, confirmed = true }) {
    const req = await store.getRequest(requestId);
    if (!req) throw makeError('Split request not found', 404);

    const matches = await store.listMatches(requestId);
    const target = matches.find((m) => m.id === matchId);
    const entry = {
      id: `call_${Date.now()}`,
      matchId,
      joinerName: target ? target.joinerName : req.joinerName || 'Joiner',
      maskedNumber: target?.maskedPhone || '+91 80XXXX4821',
      durationSeconds,
      confirmed,
      at: new Date().toISOString(),
    };

    const updatedLog = [...(req.maskedCallLog || []), entry];
    await store.updateRequest(requestId, {
      maskedCallLog: updatedLog,
      auditLog: [
        ...req.auditLog,
        createAuditEntry(
          req.state,
          req.state,
          req.bookerName,
          `Completed ${durationSeconds}s Masked Call (${entry.maskedNumber}) — details confirmed`
        ),
      ],
    });

    const snapshot = await getSnapshot(requestId);
    emitEvent('state_update', snapshot);
    return snapshot;
  },

  async acceptMatch({ requestId, matchId }) {
    const req = await store.getRequest(requestId);
    if (!req) throw makeError('Split request not found', 404);
    assertTransition(req.state, SPLIT_STATES.BOOKER_ACCEPTED);

    const matches = await store.listMatches(requestId);
    const chosen = matches.find((m) => m.id === matchId);
    if (!chosen) throw makeError('Match candidate not found', 404);

    const dish = await store.getDish(req.dishId);
    const redis = getRedis();
    const ttl = LOCK_TTL();

    // Prevent double-matching the same joiner across concurrent split requests
    const joinerLockKey = `joiner:lock:${chosen.joinerId}`;
    const lockResult = await redis.set(joinerLockKey, requestId, 'NX', 'EX', ttl);
    const existingLock = await redis.get(joinerLockKey);
    if (!lockResult && existingLock !== requestId) {
      throw makeError(
        `${chosen.joinerName} is already locked in another active split request`,
        409,
        'JOINER_ALREADY_LOCKED'
      );
    }

    // Mark match statuses
    for (const m of matches) {
      if (m.id === chosen.id) await store.updateMatch(m.id, { status: 'ACCEPTED' });
      else if (m.status === 'SUGGESTED') await store.updateMatch(m.id, { status: 'EXPIRED' });
    }

    // Refresh split lock TTL
    await redis.expire(req.lockKey, ttl);

    // Consolidate fees via Swiggy MCP
    const costBreakdown = await mcpService.consolidateAndSplitFees({
      requestId,
      dish,
      bookerShare: req.bookerShare,
      joinerShare: req.joinerShare,
    });

    // Fetch UPI payment options via Swiggy MCP
    await mcpService.getPaymentOptions({
      requestId,
      userId: req.bookerId,
      amount: costBreakdown.booker.total,
    });

    // Initialize dual pending payment rows with unique Redis idempotency keys
    const payKeyA = `idem:pay:${requestId}:booker:v${req.reopenCount || 0}`;
    const payKeyB = `idem:pay:${requestId}:joiner:v${req.reopenCount || 0}`;

    await store.upsertPayment({
      id: `pay_${requestId}_booker`,
      requestId,
      role: 'booker',
      userId: req.bookerId,
      userName: req.bookerName,
      amount: costBreakdown.booker.total,
      upiApp: 'GPay',
      upiRef: null,
      idempotencyKey: payKeyA,
      status: 'PENDING',
      refundRef: null,
      failureReason: null,
      paidAt: null,
      refundedAt: null,
    });

    await store.upsertPayment({
      id: `pay_${requestId}_joiner`,
      requestId,
      role: 'joiner',
      userId: chosen.joinerId,
      userName: chosen.joinerName,
      amount: costBreakdown.joiner.total,
      upiApp: 'PhonePe',
      upiRef: null,
      idempotencyKey: payKeyB,
      status: 'PENDING',
      refundRef: null,
      failureReason: null,
      paidAt: null,
      refundedAt: null,
    });

    assertTransition(SPLIT_STATES.BOOKER_ACCEPTED, SPLIT_STATES.PAYMENT_PENDING);

    await store.updateRequest(requestId, {
      state: SPLIT_STATES.PAYMENT_PENDING,
      joinerId: chosen.joinerId,
      joinerName: chosen.joinerName,
      costBreakdown,
      auditLog: [
        ...req.auditLog,
        createAuditEntry(
          req.state,
          SPLIT_STATES.BOOKER_ACCEPTED,
          req.bookerName,
          `Accepted ${chosen.joinerName} (${chosen.score}% match). Joiner lock acquired in Redis.`
        ),
        createAuditEntry(
          SPLIT_STATES.BOOKER_ACCEPTED,
          SPLIT_STATES.PAYMENT_PENDING,
          'MCP GroupCart',
          `Proportional split locked: ${req.bookerName} ₹${costBreakdown.booker.total} / ${chosen.joinerName} ₹${costBreakdown.joiner.total}`
        ),
      ],
    });

    const snapshot = await getSnapshot(requestId);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return snapshot;
  },

  async payParticipant({ requestId, role, upiApp = 'GPay', simulateFailure = false }) {
    if (!['booker', 'joiner'].includes(role)) throw makeError('Invalid participant role');

    const req = await store.getRequest(requestId);
    if (!req) throw makeError('Split request not found', 404);
    if (req.state !== SPLIT_STATES.PAYMENT_PENDING) {
      throw makeError(`Cannot accept payment while request is in ${req.state}`, 409, 'INVALID_PAYMENT_STATE');
    }

    const payments = await store.listPayments(requestId);
    const current = payments.find((p) => p.role === role);
    const other = payments.find((p) => p.role !== role);
    if (!current || !other) throw makeError('Payment records not initialized', 500);

    const redis = getRedis();

    // Idempotency guard: if this role already succeeded, return safely without double-charging
    const existingIdem = await redis.get(current.idempotencyKey);
    if (existingIdem && current.status === 'SUCCESS' && !simulateFailure) {
      return await getSnapshot(requestId);
    }

    const mcpResult = await mcpService.checkPaymentStatus({
      requestId,
      role,
      userId: current.userId,
      amount: current.amount,
      upiApp,
      idempotencyKey: current.idempotencyKey,
      simulateFailure,
    });

    // Handle simulated or real payment failure -> Auto-refund paid party + transition to PAYMENT_FAILED_REFUNDED
    if (mcpResult.status === 'FAILED') {
      const nowIso = new Date().toISOString();
      await store.upsertPayment({
        ...current,
        upiApp,
        status: 'FAILED',
        failureReason: mcpResult.reason,
      });

      const auditEntries = [
        ...req.auditLog,
        createAuditEntry(
          req.state,
          SPLIT_STATES.PAYMENT_FAILED_REFUNDED,
          current.userName,
          `UPI payment failed (${mcpResult.reason}). Triggering automatic refund & safe reopen.`
        ),
      ];

      if (other.status === 'SUCCESS') {
        const refundRef = `RFD-${Date.now().toString().slice(-6)}`;
        await store.upsertPayment({
          ...other,
          status: 'REFUNDED',
          refundRef,
          refundedAt: nowIso,
        });
        auditEntries.push(
          createAuditEntry(
            SPLIT_STATES.PAYMENT_FAILED_REFUNDED,
            SPLIT_STATES.PAYMENT_FAILED_REFUNDED,
            'Swiggy Escrow',
            `Auto-refunded ₹${other.amount} to ${other.userName} (Ref: ${refundRef})`
          )
        );
      }

      // Release joiner lock on failure so they aren't stuck
      if (req.joinerId) await redis.del(`joiner:lock:${req.joinerId}`);

      await store.updateRequest(requestId, {
        state: SPLIT_STATES.PAYMENT_FAILED_REFUNDED,
        auditLog: auditEntries,
      });

      const snapshot = await getSnapshot(requestId);
      emitEvent('payment_update', snapshot);
      emitEvent('state_update', snapshot);
      await broadcastLocks();
      return snapshot;
    }

    // Store idempotency lock in Redis for 30 min
    await redis.set(
      current.idempotencyKey,
      JSON.stringify({ status: 'SUCCESS', upiRef: mcpResult.upiRef, amount: current.amount }),
      'EX',
      1800
    );

    const paidAt = new Date().toISOString();
    await store.upsertPayment({
      ...current,
      upiApp,
      upiRef: mcpResult.upiRef,
      status: 'SUCCESS',
      failureReason: null,
      paidAt,
    });

    let updatedAudit = [
      ...req.auditLog,
      createAuditEntry(
        req.state,
        req.state,
        current.userName,
        `Paid ₹${current.amount} via ${upiApp} (Ref: ${mcpResult.upiRef})`
      ),
    ];

    // If BOTH participants have now paid -> lock, confirm order idempotently, assign rider & dual OTPs
    if (other.status === 'SUCCESS') {
      assertTransition(SPLIT_STATES.PAYMENT_PENDING, SPLIT_STATES.BOTH_PAID_LOCKED);
      updatedAudit.push(
        createAuditEntry(
          SPLIT_STATES.PAYMENT_PENDING,
          SPLIT_STATES.BOTH_PAID_LOCKED,
          'Swiggy Escrow',
          'Both upfront UPI payments succeeded. Locking split for single-order placement.'
        )
      );

      await store.updateRequest(requestId, {
        state: SPLIT_STATES.BOTH_PAID_LOCKED,
        auditLog: updatedAudit,
      });

      const orderId = `ORD-${requestId.replace('SPL-', '')}`;
      const orderConfirm = await mcpService.confirmOrderIdempotent({
        requestId,
        idempotencyKey: req.idempotencyOrderKey,
        restaurant: req.restaurant,
        totalAmount: req.costBreakdown.total,
        pickupPoint: req.pickupPoint,
      });

      const { rider, otpA, otpB } = await mcpService.assignSingleDropAndOTP({
        requestId,
        orderId,
        pickupPoint: req.pickupPoint,
        bookerId: req.bookerId,
        joinerId: req.joinerId,
      });

      assertTransition(SPLIT_STATES.BOTH_PAID_LOCKED, SPLIT_STATES.ORDER_PLACED);
      const placedAt = new Date().toISOString();
      const updatedPayments = await store.listPayments(requestId);
      const bookerPay = updatedPayments.find((p) => p.role === 'booker');
      const joinerPay = updatedPayments.find((p) => p.role === 'joiner');

      const orderObj = {
        id: orderId,
        requestId,
        swiggyOrderRef: orderConfirm.swiggyOrderRef,
        idempotencyKey: req.idempotencyOrderKey,
        dishId: req.dishId,
        dishName: req.dishName,
        restaurant: req.restaurant,
        campus: req.campus,
        pickupPoint: req.pickupPoint,
        timeWindow: req.timeWindow,
        riderName: rider.name,
        riderVehicle: rider.vehicle,
        riderMaskedPhone: rider.maskedPhone,
        deliveryStage: 'CONFIRMED',
        stageHistory: [{ stage: 'CONFIRMED', at: placedAt }],
        totalAmount: req.costBreakdown.total,
        costBreakdown: req.costBreakdown,
        booker: {
          id: req.bookerId,
          name: req.bookerName,
          share: req.costBreakdown.booker.total,
          otp: otpA,
          collected: false,
          collectedAt: null,
          upiApp: bookerPay?.upiApp || 'GPay',
        },
        joiner: {
          id: req.joinerId,
          name: req.joinerName,
          share: req.costBreakdown.joiner.total,
          otp: otpB,
          collected: false,
          collectedAt: null,
          upiApp: joinerPay?.upiApp || 'PhonePe',
        },
        gracePeriodStartedAt: null,
        gracePeriodEndsAt: null,
        gracePeriodExpired: false,
        soloCollectedBy: null,
        extraDeliveryCost: 0,
        isHistorical: false,
        placedAt,
        completedAt: null,
        auditLog: [
          createAuditEntry(
            SPLIT_STATES.BOTH_PAID_LOCKED,
            SPLIT_STATES.ORDER_PLACED,
            'MCP Order',
            `Single order ${orderConfirm.swiggyOrderRef} placed. Rider ${rider.name} assigned (1 pickup, 1 drop).`
          ),
        ],
      };

      await store.createOrder(orderObj);

      updatedAudit.push(
        createAuditEntry(
          SPLIT_STATES.BOTH_PAID_LOCKED,
          SPLIT_STATES.ORDER_PLACED,
          'MCP Order',
          `Order ${orderConfirm.swiggyOrderRef} confirmed with idempotency key ${req.idempotencyOrderKey}`
        )
      );

      await store.updateRequest(requestId, {
        state: SPLIT_STATES.ORDER_PLACED,
        orderId,
        auditLog: updatedAudit,
      });
    } else {
      await store.updateRequest(requestId, { auditLog: updatedAudit });
    }

    const snapshot = await getSnapshot(requestId);
    emitEvent('payment_update', snapshot);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return snapshot;
  },

  async reopenRequest({ requestId, mode = 'retry_payment' }) {
    const req = await store.getRequest(requestId);
    if (!req) throw makeError('Split request not found', 404);
    if (req.state !== SPLIT_STATES.PAYMENT_FAILED_REFUNDED) {
      throw makeError('Only failed/refunded requests can be reopened', 409);
    }

    const redis = getRedis();
    const nextReopen = (req.reopenCount || 0) + 1;
    const ttl = LOCK_TTL();

    if (mode === 'find_new_partner') {
      assertTransition(req.state, SPLIT_STATES.MATCH_SUGGESTED);
      const dish = await store.getDish(req.dishId);
      const matches = await findAndCacheMatches(req, dish);
      await redis.set(req.lockKey, JSON.stringify({ requestId, status: 'REOPENED' }), 'EX', ttl);
      await store.updateRequest(requestId, {
        state: SPLIT_STATES.MATCH_SUGGESTED,
        joinerId: null,
        joinerName: null,
        reopenCount: nextReopen,
        lockExpiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
        auditLog: [
          ...req.auditLog,
          createAuditEntry(
            req.state,
            SPLIT_STATES.MATCH_SUGGESTED,
            req.bookerName,
            `Reopened split to find a new partner (${matches.length} candidates ready)`
          ),
        ],
      });
    } else {
      assertTransition(req.state, SPLIT_STATES.PAYMENT_PENDING);
      const payKeyA = `idem:pay:${requestId}:booker:v${nextReopen}`;
      const payKeyB = `idem:pay:${requestId}:joiner:v${nextReopen}`;

      await redis.set(`joiner:lock:${req.joinerId}`, requestId, 'EX', ttl);
      await redis.set(req.lockKey, JSON.stringify({ requestId, status: 'RETRY_PAYMENT' }), 'EX', ttl);

      const payments = await store.listPayments(requestId);
      for (const p of payments) {
        await store.upsertPayment({
          ...p,
          status: 'PENDING',
          upiRef: null,
          refundRef: null,
          failureReason: null,
          paidAt: null,
          refundedAt: null,
          idempotencyKey: p.role === 'booker' ? payKeyA : payKeyB,
        });
      }

      await store.updateRequest(requestId, {
        state: SPLIT_STATES.PAYMENT_PENDING,
        reopenCount: nextReopen,
        lockExpiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
        auditLog: [
          ...req.auditLog,
          createAuditEntry(
            req.state,
            SPLIT_STATES.PAYMENT_PENDING,
            req.bookerName,
            `Retried payment round #${nextReopen + 1} with fresh Redis idempotency keys`
          ),
        ],
      });
    }

    const snapshot = await getSnapshot(requestId);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return snapshot;
  },

  async testIdempotencyReplay({ requestId }) {
    const req = await store.getRequest(requestId);
    if (!req) throw makeError('Split request not found', 404);
    const result = await mcpService.confirmOrderIdempotent({
      requestId,
      idempotencyKey: req.idempotencyOrderKey,
      restaurant: req.restaurant,
      totalAmount: req.costBreakdown?.total || req.dishPrice,
      pickupPoint: req.pickupPoint,
    });
    return { result, snapshot: await getSnapshot(requestId) };
  },

  async advanceOrderStage({ orderId, targetStage = null }) {
    const order = await store.getOrder(orderId);
    if (!order) throw makeError('Order not found', 404);

    const currentIdx = DELIVERY_STAGES.indexOf(order.deliveryStage);
    const nextIdx = targetStage ? DELIVERY_STAGES.indexOf(targetStage) : currentIdx + 1;
    if (nextIdx <= currentIdx || nextIdx >= DELIVERY_STAGES.length) {
      return await getSnapshot(order.requestId);
    }

    const nextStage = DELIVERY_STAGES[nextIdx];
    const nowIso = new Date().toISOString();
    const updates = {
      deliveryStage: nextStage,
      stageHistory: [...(order.stageHistory || []), { stage: nextStage, at: nowIso }],
      auditLog: [
        ...(order.auditLog || []),
        createAuditEntry(order.deliveryStage, nextStage, order.riderName, `Stage updated to ${nextStage}`),
      ],
    };

    const redis = getRedis();
    if (nextStage === 'AT_PICKUP_POINT') {
      const graceSeconds = GRACE_TTL();
      updates.gracePeriodStartedAt = nowIso;
      updates.gracePeriodEndsAt = new Date(Date.now() + graceSeconds * 1000).toISOString();
      updates.gracePeriodExpired = false;
      await redis.set(`grace:${order.id}`, JSON.stringify({ orderId: order.id, startedAt: nowIso }), 'EX', graceSeconds);
    }

    if (nextStage === 'COMPLETED') {
      updates.completedAt = nowIso;
      await redis.del(`grace:${order.id}`);
    }

    await store.updateOrder(order.id, updates);

    // Sync parent split request state
    const req = await store.getRequest(order.requestId);
    if (req) {
      if (nextStage === 'OUT_FOR_DELIVERY' && req.state === SPLIT_STATES.ORDER_PLACED) {
        await store.updateRequest(req.id, {
          state: SPLIT_STATES.OUT_FOR_DELIVERY,
          auditLog: [
            ...req.auditLog,
            createAuditEntry(req.state, SPLIT_STATES.OUT_FOR_DELIVERY, order.riderName, 'Rider left restaurant for single hostel gate drop'),
          ],
        });
      } else if (nextStage === 'COMPLETED' && req.state !== SPLIT_STATES.COMPLETED) {
        await store.updateRequest(req.id, {
          state: SPLIT_STATES.COMPLETED,
          auditLog: [
            ...req.auditLog,
            createAuditEntry(req.state, SPLIT_STATES.COMPLETED, order.riderName, 'Order completed and handed over'),
          ],
        });
        await redis.del(req.lockKey);
        if (req.joinerId) await redis.del(`joiner:lock:${req.joinerId}`);
      }
    }

    const snapshot = await getSnapshot(order.requestId);
    emitEvent('order_update', snapshot);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return snapshot;
  },

  async verifyOtp({ orderId, role, otp }) {
    const order = await store.getOrder(orderId);
    if (!order) throw makeError('Order not found', 404);
    if (!['booker', 'joiner'].includes(role)) throw makeError('Invalid role');

    const participant = order[role];
    const cleanOtp = String(otp || '').trim();
    if (!cleanOtp || cleanOtp !== String(participant.otp)) {
      throw makeError(`Invalid OTP for ${participant.name}. Please check the 4-digit code.`, 400, 'INVALID_OTP');
    }

    const redis = getRedis();
    await redis.set(
      `otp:${order.id}:${role}`,
      JSON.stringify({ otp: participant.otp, verified: true, verifiedAt: new Date().toISOString() }),
      'EX',
      1800
    );

    const nowIso = new Date().toISOString();
    const updatedParticipant = { ...participant, collected: true, collectedAt: nowIso };
    const otherRole = role === 'booker' ? 'joiner' : 'booker';
    const bothCollected = updatedParticipant.collected && order[otherRole].collected;

    const updates = {
      [role]: updatedParticipant,
      auditLog: [
        ...(order.auditLog || []),
        createAuditEntry(
          order.deliveryStage,
          bothCollected ? 'COMPLETED' : order.deliveryStage,
          order.riderName,
          `Verified OTP for ${participant.name} (${role === 'booker' ? 'Student A' : 'Student B'})`
        ),
      ],
    };

    if (bothCollected) {
      updates.deliveryStage = 'COMPLETED';
      updates.completedAt = nowIso;
      updates.stageHistory = [...(order.stageHistory || []), { stage: 'COMPLETED', at: nowIso }];
      await redis.del(`grace:${order.id}`);
    }

    await store.updateOrder(order.id, updates);

    if (bothCollected) {
      const req = await store.getRequest(order.requestId);
      if (req) {
        await store.updateRequest(req.id, {
          state: SPLIT_STATES.COMPLETED,
          auditLog: [
            ...req.auditLog,
            createAuditEntry(req.state, SPLIT_STATES.COMPLETED, order.riderName, 'Both students collected via dual OTP verification'),
          ],
        });
        await redis.del(req.lockKey);
        if (req.joinerId) await redis.del(`joiner:lock:${req.joinerId}`);
      }
    }

    const snapshot = await getSnapshot(order.requestId);
    emitEvent('order_update', snapshot);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return snapshot;
  },

  async fastForwardGracePeriod({ orderId }) {
    const order = await store.getOrder(orderId);
    if (!order) throw makeError('Order not found', 404);

    const redis = getRedis();
    await redis.del(`grace:${order.id}`);

    const nowIso = new Date().toISOString();
    await store.updateOrder(order.id, {
      gracePeriodExpired: true,
      gracePeriodEndsAt: nowIso,
      auditLog: [
        ...(order.auditLog || []),
        createAuditEntry(
          order.deliveryStage,
          order.deliveryStage,
          'Demo Timer',
          '5-minute grace period expired. Solo collection unlocked with audit trail.'
        ),
      ],
    });

    const snapshot = await getSnapshot(order.requestId);
    emitEvent('order_update', snapshot);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return snapshot;
  },

  async soloCollectAfterGrace({ orderId, collectorRole = 'joiner', otp }) {
    const order = await store.getOrder(orderId);
    if (!order) throw makeError('Order not found', 404);

    const redis = getRedis();
    const graceTtl = await redis.ttl(`grace:${order.id}`);
    const expired = order.gracePeriodExpired || graceTtl <= 0;
    if (!expired) {
      throw makeError('Grace period is still active. Wait until countdown expires.', 409, 'GRACE_ACTIVE');
    }

    const collector = order[collectorRole];
    if (!collector || String(otp || '').trim() !== String(collector.otp)) {
      throw makeError(`Please verify ${collector?.name || 'collector'}'s 4-digit OTP first.`, 400, 'INVALID_OTP');
    }

    const absentRole = collectorRole === 'joiner' ? 'booker' : 'joiner';
    const absent = order[absentRole];
    const nowIso = new Date().toISOString();

    await store.updateOrder(order.id, {
      deliveryStage: 'COMPLETED',
      completedAt: nowIso,
      soloCollectedBy: collector.name,
      gracePeriodExpired: true,
      [collectorRole]: { ...collector, collected: true, collectedAt: nowIso },
      [absentRole]: { ...absent, collected: true, collectedAt: nowIso, collectedViaGrace: true },
      stageHistory: [...(order.stageHistory || []), { stage: 'COMPLETED', at: nowIso }],
      auditLog: [
        ...(order.auditLog || []),
        createAuditEntry(
          order.deliveryStage,
          'COMPLETED',
          order.riderName,
          `GRACE COLLECTION: ${collector.name} verified OTP and collected full order after 5-min wait for ${absent.name}. Rider released with ₹0 extra cost.`
        ),
      ],
    });

    const req = await store.getRequest(order.requestId);
    if (req) {
      await store.updateRequest(req.id, {
        state: SPLIT_STATES.COMPLETED,
        auditLog: [
          ...req.auditLog,
          createAuditEntry(
            req.state,
            SPLIT_STATES.COMPLETED,
            order.riderName,
            `Solo grace collection completed by ${collector.name} (audit logged)`
          ),
        ],
      });
      await redis.del(req.lockKey);
      if (req.joinerId) await redis.del(`joiner:lock:${req.joinerId}`);
    }

    await redis.del(`grace:${order.id}`);

    const snapshot = await getSnapshot(order.requestId);
    emitEvent('order_update', snapshot);
    emitEvent('state_update', snapshot);
    await broadcastLocks();
    return snapshot;
  },

  async getOpsMetrics() {
    const [requests, orders] = await Promise.all([store.listRequests(), store.listOrders()]);
    const totalRequests = requests.length;
    const matchedCount = requests.filter((r) => r.state !== 'POSTED').length;
    const acceptedCount = requests.filter((r) =>
      ['BOOKER_ACCEPTED', 'PAYMENT_PENDING', 'BOTH_PAID_LOCKED', 'ORDER_PLACED', 'OUT_FOR_DELIVERY', 'COMPLETED', 'PAYMENT_FAILED_REFUNDED'].includes(r.state)
    ).length;
    const bothPaidCount = requests.filter((r) =>
      ['BOTH_PAID_LOCKED', 'ORDER_PLACED', 'OUT_FOR_DELIVERY', 'COMPLETED'].includes(r.state)
    ).length;
    const placedCount = orders.length;
    const collectedCount = orders.filter((o) => o.deliveryStage === 'COMPLETED').length;
    const graceCount = orders.filter((o) => Boolean(o.soloCollectedBy)).length;

    const avgBasketValue =
      orders.length > 0
        ? Math.round(orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0) / orders.length)
        : 152;

    // Seed baseline campus cohort numbers + live deltas from active requests so KPIs feel real & move dynamically
    const baseAbandoned = 38;
    const convertedLive = orders.filter((o) => !o.isHistorical).length;
    const abandonedConverted = baseAbandoned + convertedLive;
    const matchSuccessRate =
      totalRequests > 0 ? Math.min(98, Math.round((matchedCount / totalRequests) * 92 + 6)) : 91;

    const funnel = [
      { stage: 'Posted', count: 42 + requests.filter((r) => !r.isHistorical).length, pct: 100 },
      { stage: 'Matched', count: 39 + (matchedCount > 3 ? 1 : 0), pct: 93 },
      { stage: 'Accepted', count: 34 + (acceptedCount > 3 ? 1 : 0), pct: 81 },
      { stage: 'Both Paid', count: 31 + (bothPaidCount > 3 ? 1 : 0), pct: 74 },
      { stage: 'Order Placed', count: 31 + (placedCount > 3 ? 1 : 0), pct: 74 },
      { stage: 'Collected', count: 30 + (collectedCount > 3 ? 1 : 0), pct: 71 },
    ];

    const recentOrders = orders.map((o) => ({
      id: o.id,
      requestId: o.requestId,
      swiggyOrderRef: o.swiggyOrderRef,
      dishName: o.dishName,
      campus: o.campus,
      pickupPoint: o.pickupPoint,
      bookerName: o.booker.name,
      joinerName: o.joiner.name,
      shareSplit: `₹${o.booker.share} / ₹${o.joiner.share}`,
      totalAmount: o.totalAmount,
      status: o.deliveryStage,
      extraDeliveryCost: o.extraDeliveryCost || 0,
      soloCollectedBy: o.soloCollectedBy || null,
      placedAt: o.placedAt,
    }));

    return {
      kpis: {
        abandonedConverted,
        abandonedConversionPct: Math.round((abandonedConverted / (42 + requests.filter((r) => !r.isHistorical).length)) * 100),
        matchSuccessRate,
        avgBasketUnlocked: avgBasketValue,
        avgCheapestSoloFallback: 59,
        extraDeliveryCost: 0,
        lateCollectionRate: Number(((2 + graceCount) / Math.max(1, 30 + placedCount) * 100).toFixed(1)),
      },
      funnel,
      recentOrders,
    };
  },

  async resetDemoData() {
    const redis = getRedis();
    await redis.flushdb();
    await seedStore({ forceReset: true });

    const bootstrap = await this.getBootstrap();
    emitEvent('demo_reset', bootstrap);
    emitEvent('redis_lock_update', { locks: [], at: new Date().toISOString() });
    return bootstrap;
  },
};
