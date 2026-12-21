// client/src/shells/StudentShell.jsx
import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { api, subscribeEvents } from '../lib/api';
import { getName } from '../lib/role';
import {
  setJoinerAccepted,
  clearJoinerAccepted,
  clearAllFlags,
  subscribe as busSubscribe,
} from '../lib/bus';
import { Navbar } from '../components/Navbar';
import { StepRail } from '../components/StepRail';
import { McpDrawer } from '../components/McpDrawer';
import { ToastStack } from '../components/Toast';
import { BookerPostView } from '../views/BookerPostView';
import { MatchingView } from '../views/MatchingView';
import { PaymentView } from '../views/PaymentView';
import { LiveOrderView } from '../views/LiveOrderView';
import { OpsDashboardView } from '../views/OpsDashboardView';

// ─── Screen derivation (used by bootstrap + SSE auto-advance) ───
const SCREEN_ORDER = ['post', 'match', 'pay', 'order', 'ops'];

function deriveScreen(requestState, hasOrder) {
  if (
    hasOrder ||
    ['ORDER_PLACED', 'OUT_FOR_DELIVERY', 'COMPLETED'].includes(requestState)
  ) {
    return 'order';
  }
  if (
    [
      'PAYMENT_PENDING',
      'BOTH_PAID_LOCKED',
      'PAYMENT_FAILED_REFUNDED',
      'JOINER_ACCEPTED',
    ].includes(requestState)
  ) {
    return 'pay';
  }
  if (['MATCH_SUGGESTED', 'BOOKER_ACCEPTED'].includes(requestState)) {
    return 'match';
  }
  return 'post';
}

export default function StudentShell() {
  const [bootstrapping, setBootstrapping] = useState(true);
  const [bootError, setBootError] = useState(null);
  const [loading, setLoading] = useState(false);

  const [campus, setCampus] = useState('IIT Campus North');
  const [infra, setInfra] = useState({ dbMode: 'memory', redisMode: 'memory' });
  const [dishes, setDishes] = useState([]);
  const [pickupPoints, setPickupPoints] = useState([]);
  const [timeWindows, setTimeWindows] = useState([]);
  const [preferenceTags, setPreferenceTags] = useState([]);

  const [activeRequest, setActiveRequest] = useState(null);
  const [matches, setMatches] = useState([]);
  const [payments, setPayments] = useState([]);
  const [order, setOrder] = useState(null);
  const [locks, setLocks] = useState([]);
  const [mcpLogs, setMcpLogs] = useState([]);
  const [ops, setOps] = useState(null);

  const myName = getName(); // 'Aarav' or 'Priya'
  const persona = myName && /priya/i.test(myName) ? 'joiner' : 'booker';

  const [screen, setScreen] = useState('post'); // post | match | pay | order | ops
  const [mcpOpen, setMcpOpen] = useState(false);
  const [traceFilterId, setTraceFilterId] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [tickOffset, setTickOffset] = useState(0);

  const pushToast = useCallback((message, type = 'info', title = null) => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type, title }]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applySnapshot = useCallback((snap) => {
    if (!snap) return;
    setActiveRequest(snap.request ?? null);
    setMatches(snap.matches ?? []);
    setPayments(snap.payments ?? []);
    setOrder(snap.order ?? null);
    if (Array.isArray(snap.locks)) setLocks(snap.locks);
    setTickOffset(0);
  }, []);

  const applyBootstrap = useCallback(
    (data) => {
      setCampus(data.campus || 'IIT Campus North');
      setDishes(data.dishes || []);
      setPickupPoints(data.pickupPoints || []);
      setTimeWindows(data.timeWindows || []);
      setPreferenceTags(data.preferenceTags || []);
      setMcpLogs(data.mcpLogs || []);
      setOps(data.ops || null);
      if (data.infra) setInfra(data.infra);
      applySnapshot(data.active);
    },
    [applySnapshot]
  );

  const refreshOps = useCallback(async () => {
    try {
      const nextOps = await api.getOpsMetrics();
      setOps(nextOps);
    } catch {
      // non-fatal
    }
  }, []);

  // Advance screen forward only — never yank the user off an earlier step
  const advanceScreen = useCallback((snap) => {
    const hasOrder = Boolean(snap?.order);
    const state = snap?.request?.state;
    const next = deriveScreen(state, hasOrder);
    setScreen((current) => {
      const currIdx = SCREEN_ORDER.indexOf(current);
      const nextIdx = SCREEN_ORDER.indexOf(next);
      // If currently on 'ops' (manual), don't auto-jump unless order was placed
      if (current === 'ops' && next !== 'order') return current;
      return nextIdx > currIdx ? next : current;
    });
  }, []);

  // ─── Bootstrap load ───
  useEffect(() => {
    let mounted = true;
    api
      .getBootstrap()
      .then((data) => {
        if (!mounted) return;
        applyBootstrap(data);
        const state = data.active?.request?.state;
        const hasOrder = Boolean(data.active?.order);
        setScreen(deriveScreen(state, hasOrder));
      })
      .catch((err) => {
        if (mounted) setBootError(err.message);
      })
      .finally(() => {
        if (mounted) setBootstrapping(false);
      });

    return () => {
      mounted = false;
    };
  }, [applyBootstrap]);

  // ─── SSE subscription ───
  useEffect(() => {
    const unsubscribe = subscribeEvents({
      onConnected: () => setSseConnected(true),
      onError: () => setSseConnected(false),
      onStateUpdate: (snap) => {
        applySnapshot(snap);
        advanceScreen(snap);
        refreshOps();
      },
      onPaymentUpdate: (snap) => {
        applySnapshot(snap);
        advanceScreen(snap);
      },
      onOrderUpdate: (snap) => {
        applySnapshot(snap);
        advanceScreen(snap);
        refreshOps();
      },
      onMcpTrace: (entry) => {
        setMcpLogs((prev) =>
          [entry, ...prev.filter((l) => l.id !== entry.id)].slice(0, 100)
        );
      },
      onLocksUpdate: (payload) => {
        if (Array.isArray(payload?.locks)) {
          setLocks(payload.locks);
          setTickOffset(0);
        }
      },
      onDemoReset: (data) => {
        clearAllFlags();
        applyBootstrap(data);
        setScreen('post');
        setTraceFilterId(null);
      },
    });
    return unsubscribe;
  }, [applyBootstrap, applySnapshot, advanceScreen, refreshOps]);

  // ─── BroadcastChannel listener (frontend-first joiner-accept sync) ───
  useEffect(() => {
    const unsub = busSubscribe((msg) => {
      if (!activeRequest?.id) return;
      if (
        msg?.event === 'joiner_accepted' &&
        msg.payload?.requestId === activeRequest.id
      ) {
        // Both tabs move to payment together
        setScreen('pay');
        // Also nudge the match to ACCEPTED client-side for instant UI feedback
        setMatches((prev) =>
          prev.map((m) =>
            m.status === 'REJECTED' ? m : { ...m, status: 'ACCEPTED' }
          )
        );
        pushToast(
          `${msg.payload.by || 'Student B'} accepted — ready to pay!`,
          'success',
          'Joiner Accepted'
        );
      }
    });
    return unsub;
  }, [activeRequest?.id, pushToast]);

  // ─── Local 1-second TTL ticker ───
  useEffect(() => {
    const id = setInterval(() => {
      setTickOffset((t) => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const handleCreateSplit = async (payload) => {
    setLoading(true);
    try {
      const result = await api.createSplit(payload);
      applySnapshot(result);
      setScreen('match');
      refreshOps();
      pushToast(
        `${result.matches.length} verified campus peers ranked. 10-min Redis lock acquired.`,
        'success',
        'AI Match Ready'
      );
    } catch (err) {
      pushToast(err.message, 'error', 'Could not post split');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptMatch = async (matchId) => {
    if (!activeRequest) return;
    setLoading(true);
    try {
      const snap = await api.acceptMatch(activeRequest.id, matchId);
      applySnapshot(snap);
      // Booker just accepted → stay on 'match' until joiner also accepts
      pushToast(
        'You accepted. Waiting for the other student to join and confirm.',
        'success',
        'Match Accepted'
      );
      refreshOps();
    } catch (err) {
      pushToast(err.message, 'error', 'Could not accept match');
    } finally {
      setLoading(false);
    }
  };

  // ─── Joiner Accept (production endpoint + frontend fallback) ───
  const handleJoinerAccept = async (matchId) => {
    if (!activeRequest) return;
    setLoading(true);
    try {
      const snap = await api.joinerAccept(activeRequest.id, matchId);

      if (snap) {
        // ✅ Backend supports the endpoint — real production path
        applySnapshot(snap);
        setScreen('pay');
        pushToast(
          'You joined the split! Pay your share to place the order.',
          'success',
          'Joined Split'
        );
      } else {
        // ⚠️ Frontend-first fallback — BroadcastChannel + local flag
        setJoinerAccepted(activeRequest.id, myName || 'Student B');
        setMatches((prev) =>
          prev.map((m) => (m.id === matchId ? { ...m, status: 'ACCEPTED' } : m))
        );
        pushToast(
          'You joined the split! Pay your share to place the order.',
          'success',
          'Joined Split'
        );
      }
    } catch (err) {
      pushToast(err.message, 'error', 'Could not join split');
    } finally {
      setLoading(false);
    }
  };

  const handleRejectMatch = async (matchId) => {
    if (!activeRequest) return;
    setLoading(true);
    try {
      const snap = await api.rejectMatch(activeRequest.id, matchId);
      applySnapshot(snap);
      pushToast('Candidate removed from suggestions.', 'info');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleMaskedCallComplete = async (matchId, durationSeconds) => {
    if (!activeRequest) return;
    try {
      const snap = await api.logMaskedCall(activeRequest.id, {
        matchId,
        durationSeconds,
        confirmed: true,
      });
      applySnapshot(snap);
      pushToast(
        'Pickup gate & timing confirmed with zero phone number sharing.',
        'success',
        'Masked Call Logged'
      );
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handlePay = async (role, upiApp, simulateFailure) => {
    if (!activeRequest) return;
    setLoading(true);
    try {
      const snap = await api.payParticipant(activeRequest.id, {
        role,
        upiApp,
        simulateFailure,
      });
      applySnapshot(snap);
      advanceScreen(snap);
      refreshOps();

      if (snap.request?.state === 'PAYMENT_FAILED_REFUNDED') {
        pushToast(
          'Simulated UPI failure detected. Paid party auto-refunded & split lock released.',
          'error',
          'Auto-Refund Triggered'
        );
      } else if (snap.order) {
        pushToast(
          `Single order ${snap.order.swiggyOrderRef} confirmed idempotently! Dual OTPs issued.`,
          'success',
          'Both Payments Locked'
        );
      } else {
        pushToast(
          `${role === 'booker' ? 'Student A' : 'Student B'} paid via ${upiApp}. Waiting for partner.`,
          'success',
          'Payment Captured'
        );
      }
    } catch (err) {
      pushToast(err.message, 'error', 'Payment Error');
    } finally {
      setLoading(false);
    }
  };

  const handleReopen = async (mode) => {
    if (!activeRequest) return;
    setLoading(true);
    try {
      clearJoinerAccepted(activeRequest.id);
      const snap = await api.reopenSplit(activeRequest.id, mode);
      applySnapshot(snap);
      setScreen(mode === 'find_new_partner' ? 'match' : 'pay');
      pushToast(
        mode === 'find_new_partner'
          ? 'Split reopened with fresh Redis lock for new matching.'
          : 'Fresh idempotency keys generated. Ready to retry payments.',
        'info',
        'Split Reopened'
      );
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleTestIdempotency = async () => {
    if (!activeRequest) return;
    try {
      const { result } = await api.testIdempotencyReplay(activeRequest.id);
      pushToast(
        result.deduplicated
          ? `Deduplicated! Returned existing ${result.swiggyOrderRef} without creating a duplicate order.`
          : `Confirmed ${result.swiggyOrderRef}.`,
        'info',
        'Redis Idempotency Guard'
      );
      setMcpOpen(true);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleAdvanceStage = async (orderId) => {
    setLoading(true);
    try {
      const snap = await api.advanceOrderStage(orderId);
      applySnapshot(snap);
      refreshOps();
      pushToast(
        `Order moved to ${snap.order?.deliveryStage?.replace(/_/g, ' ')}.`,
        'info'
      );
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (orderId, role, otp) => {
    setLoading(true);
    try {
      const snap = await api.verifyOtp(orderId, role, otp);
      applySnapshot(snap);
      refreshOps();
      pushToast(
        snap.order?.deliveryStage === 'COMPLETED'
          ? 'Both OTPs verified! Split order marked Completed.'
          : `${role === 'booker' ? 'Student A' : 'Student B'} OTP verified!`,
        'success',
        'Handover Verified'
      );
    } catch (err) {
      pushToast(err.message, 'error', 'OTP Verification Failed');
    } finally {
      setLoading(false);
    }
  };

  const handleExpireGrace = async (orderId) => {
    setLoading(true);
    try {
      const snap = await api.expireGracePeriod(orderId);
      applySnapshot(snap);
      pushToast(
        '5-minute grace period expired. Solo collection unlocked with audit log.',
        'info',
        'Grace Expired'
      );
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSoloCollect = async (orderId, collectorRole, otp) => {
    setLoading(true);
    try {
      const snap = await api.soloCollectAfterGrace(orderId, collectorRole, otp);
      applySnapshot(snap);
      refreshOps();
      pushToast(
        'Grace-period solo collection recorded in audit log. Rider released with ₹0 extra cost.',
        'success',
        'Solo Collection Complete'
      );
    } catch (err) {
      pushToast(err.message, 'error', 'Grace Collection Error');
    } finally {
      setLoading(false);
    }
  };

  const handleInspectTrace = (requestId) => {
    setTraceFilterId(requestId || null);
    setMcpOpen(true);
  };

  const handleResetDemo = async () => {
    setLoading(true);
    try {
      clearAllFlags();
      const data = await api.resetDemo();
      applyBootstrap(data);
      setScreen('post');
      setTraceFilterId(null);
      pushToast(
        'Seeded fresh students, dishes, and historical KPIs.',
        'success',
        'Demo Reset Complete'
      );
    } catch (err) {
      pushToast(err.message, 'error', 'Reset Failed');
    } finally {
      setLoading(false);
    }
  };

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-swiggy-cream px-4 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-swiggy-orange" />
        <p className="mt-3 font-display text-base font-bold text-swiggy-charcoal">
          Loading Swiggy Splitz...
        </p>
        <p className="mt-1 text-xs text-swiggy-muted">
          Connecting to API, MongoDB/Redis &amp; Swiggy MCP layer
        </p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-swiggy-cream px-4 text-center">
        <div className="max-w-md rounded-3xl border border-red-200 bg-white p-6 shadow-card">
          <AlertCircle className="mx-auto h-10 w-10 text-swiggy-error" />
          <h1 className="mt-3 font-display text-lg font-bold text-swiggy-charcoal">
            Cannot reach Swiggy Splitz API
          </h1>
          <p className="mt-1.5 text-xs text-swiggy-muted">{bootError}</p>
          <p className="mt-3 rounded-xl bg-swiggy-cream p-2.5 font-mono text-[11px] text-swiggy-charcoal">
            Start the backend with: npm run dev
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-swiggy-orange px-4 py-2 text-xs font-bold text-white"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-swiggy-cream flex flex-col">
      <Navbar
        mcpCount={mcpLogs.length}
        lockCount={locks.length}
        onToggleMcp={() => setMcpOpen((v) => !v)}
        sseConnected={sseConnected}
        campus={campus}
        onOpenOps={() => {
          setScreen('ops');
          refreshOps();
        }}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-6 pb-16">
        {screen !== 'ops' ? (
          <StepRail
            activeScreen={screen}
            onSelectScreen={setScreen}
            requestState={activeRequest?.state}
            hasOrder={Boolean(order)}
          />
        ) : null}

        {screen === 'post' ? (
          <BookerPostView
            dishes={dishes}
            pickupPoints={pickupPoints}
            timeWindows={timeWindows}
            preferenceTags={preferenceTags}
            onCreateSplit={handleCreateSplit}
            loading={loading}
          />
        ) : null}

        {screen === 'match' ? (
          <MatchingView
            request={activeRequest}
            matches={matches}
            tickOffset={tickOffset}
            persona={persona}
            myName={myName}
            loading={loading}
            onAcceptMatch={handleAcceptMatch}
            onRejectMatch={handleRejectMatch}
            onMaskedCallComplete={handleMaskedCallComplete}
            onJoinerAccept={handleJoinerAccept}
            onBackToPost={() => setScreen('post')}
          />
        ) : null}

        {screen === 'pay' ? (
          <PaymentView
            request={activeRequest}
            payments={payments}
            tickOffset={tickOffset}
            persona={persona}
            myName={myName}
            loading={loading}
            onPay={handlePay}
            onReopen={handleReopen}
            onGoToOrder={() => setScreen('order')}
            onTestIdempotency={handleTestIdempotency}
          />
        ) : null}

        {screen === 'order' ? (
          <LiveOrderView
            request={activeRequest}
            order={order}
            tickOffset={tickOffset}
            persona={persona}
            myName={myName}
            loading={loading}
            onAdvanceStage={handleAdvanceStage}
            onVerifyOtp={handleVerifyOtp}
            onExpireGrace={handleExpireGrace}
            onSoloCollect={handleSoloCollect}
            onOpenTrace={handleInspectTrace}
          />
        ) : null}

        {screen === 'ops' ? (
          <OpsDashboardView
            ops={ops}
            onResetDemo={handleResetDemo}
            onInspectTrace={handleInspectTrace}
            loading={loading}
          />
        ) : null}
      </main>

      <footer className="border-t border-swiggy-border/70 bg-white/70 py-4 px-4 text-center text-[11px] text-swiggy-muted">
        <strong>Swiggy Splitz</strong> prototype by{' '}
        <strong>Team Zestack</strong> • Built for Swiggy's{' '}
        <em>Food for Thought 2.0</em> competition • Simulated Swiggy MCP layer
        &amp; mocked UPI escrow.
      </footer>

      <McpDrawer
        open={mcpOpen}
        onClose={() => setMcpOpen((v) => !v)}
        logs={mcpLogs}
        locks={locks}
        tickOffset={tickOffset}
        infra={infra}
        filterRequestId={traceFilterId}
        onClearFilter={() => setTraceFilterId(null)}
        onResetDemo={handleResetDemo}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}