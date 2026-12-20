import express from 'express';
import { getDbMode } from '../config/db.js';
import { getRedisMode, getActiveRedisLocks } from '../config/redis.js';
import { registerSseClient } from '../services/events.js';
import { splitService, getSnapshot } from '../services/splitService.js';
import { mcpService } from '../services/mcpService.js';
import { store } from '../services/store.js';

const router = express.Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Health & runtime mode
router.get('/health', (req, res) => {
  res.json({
    ok: true,
    service: 'Swiggy Splitz API',
    dbMode: getDbMode(),
    redisMode: getRedisMode(),
    timestamp: new Date().toISOString(),
  });
});

// Live SSE updates stream
router.get('/events', (req, res) => {
  const cleanup = registerSseClient(res);
  req.on('close', cleanup);
});

// Initial bootstrap payload
router.get(
  '/bootstrap',
  asyncHandler(async (req, res) => {
    const data = await splitService.getBootstrap();
    res.json({
      ...data,
      infra: { dbMode: getDbMode(), redisMode: getRedisMode() },
    });
  })
);

// Menu / Dishes
router.get(
  '/dishes',
  asyncHandler(async (req, res) => {
    const { q, vegOnly, maxBudget } = req.query;
    if (q || vegOnly === 'true' || maxBudget) {
      const dishes = await mcpService.searchDishes({
        requestId: null,
        campus: 'IIT Campus North',
        query: q || '',
        vegOnly: vegOnly === 'true',
        maxBudget: maxBudget ? Number(maxBudget) : null,
      });
      return res.json({ dishes });
    }
    res.json({ dishes: await store.listDishes() });
  })
);

// Split Requests lifecycle
router.get(
  '/splits/active',
  asyncHandler(async (req, res) => {
    res.json(await getSnapshot(req.query.requestId || null));
  })
);

router.post(
  '/splits',
  asyncHandler(async (req, res) => {
    const result = await splitService.createSplitRequest(req.body || {});
    res.status(201).json(result);
  })
);

router.post(
  '/splits/:requestId/matches/:matchId/reject',
  asyncHandler(async (req, res) => {
    const result = await splitService.rejectMatch({
      requestId: req.params.requestId,
      matchId: req.params.matchId,
    });
    res.json(result);
  })
);

router.post(
  '/splits/:requestId/matches/:matchId/accept',
  asyncHandler(async (req, res) => {
    const result = await splitService.acceptMatch({
      requestId: req.params.requestId,
      matchId: req.params.matchId,
    });
    res.json(result);
  })
);

router.post(
  '/splits/:requestId/masked-call',
  asyncHandler(async (req, res) => {
    const result = await splitService.logMaskedCall({
      requestId: req.params.requestId,
      matchId: req.body?.matchId,
      durationSeconds: req.body?.durationSeconds || 15,
      confirmed: req.body?.confirmed ?? true,
    });
    res.json(result);
  })
);

// Dual proportional UPI payment
router.post(
  '/splits/:requestId/pay',
  asyncHandler(async (req, res) => {
    const result = await splitService.payParticipant({
      requestId: req.params.requestId,
      role: req.body?.role,
      upiApp: req.body?.upiApp || 'GPay',
      simulateFailure: Boolean(req.body?.simulateFailure),
    });
    res.json(result);
  })
);

router.post(
  '/splits/:requestId/reopen',
  asyncHandler(async (req, res) => {
    const result = await splitService.reopenRequest({
      requestId: req.params.requestId,
      mode: req.body?.mode || 'retry_payment',
    });
    res.json(result);
  })
);

router.post(
  '/splits/:requestId/idempotency-check',
  asyncHandler(async (req, res) => {
    const result = await splitService.testIdempotencyReplay({
      requestId: req.params.requestId,
    });
    res.json(result);
  })
);

// Live Order & Dual OTP Collection
router.post(
  '/orders/:orderId/advance',
  asyncHandler(async (req, res) => {
    const result = await splitService.advanceOrderStage({
      orderId: req.params.orderId,
      targetStage: req.body?.targetStage || null,
    });
    res.json(result);
  })
);

router.post(
  '/orders/:orderId/verify-otp',
  asyncHandler(async (req, res) => {
    const result = await splitService.verifyOtp({
      orderId: req.params.orderId,
      role: req.body?.role,
      otp: req.body?.otp,
    });
    res.json(result);
  })
);

router.post(
  '/orders/:orderId/grace/expire',
  asyncHandler(async (req, res) => {
    const result = await splitService.fastForwardGracePeriod({
      orderId: req.params.orderId,
    });
    res.json(result);
  })
);

router.post(
  '/orders/:orderId/grace/collect',
  asyncHandler(async (req, res) => {
    const result = await splitService.soloCollectAfterGrace({
      orderId: req.params.orderId,
      collectorRole: req.body?.collectorRole || 'joiner',
      otp: req.body?.otp,
    });
    res.json(result);
  })
);

// Swiggy MCP Trace & Redis Locks inspector
router.get(
  '/mcp/logs',
  asyncHandler(async (req, res) => {
    const limit = Number(req.query.limit || 80);
    const logs = await mcpService.getLogs({
      requestId: req.query.requestId || null,
      limit,
    });
    const locks = await getActiveRedisLocks();
    res.json({ logs, locks, dbMode: getDbMode(), redisMode: getRedisMode() });
  })
);

// Swiggy Ops Dashboard
router.get(
  '/ops/metrics',
  asyncHandler(async (req, res) => {
    res.json(await splitService.getOpsMetrics());
  })
);

// Reset Demo Data
router.post(
  '/demo/reset',
  asyncHandler(async (req, res) => {
    const bootstrap = await splitService.resetDemoData();
    res.json({
      ...bootstrap,
      infra: { dbMode: getDbMode(), redisMode: getRedisMode() },
    });
  })
);

export default router;
