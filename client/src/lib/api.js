// client/src/lib/api.js
async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }

  return data;
}

export const api = {
  getBootstrap: () => request('/api/bootstrap'),
  getMcpLogs: (requestId = null) =>
    request(`/api/mcp/logs${requestId ? `?requestId=${encodeURIComponent(requestId)}` : ''}`),
  getOpsMetrics: () => request('/api/ops/metrics'),
  createSplit: (payload) =>
    request('/api/splits', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  acceptMatch: (requestId, matchId) =>
    request(`/api/splits/${requestId}/matches/${matchId}/accept`, { method: 'POST' }),
  rejectMatch: (requestId, matchId) =>
    request(`/api/splits/${requestId}/matches/${matchId}/reject`, { method: 'POST' }),

  /**
   * Production endpoint for the joiner's accept.
   * Returns null if the backend doesn't implement it yet (404/405),
   * so the caller can fall back to the local BroadcastChannel path.
   */
  joinerAccept: async (requestId, matchId) => {
    try {
      return await request(`/api/splits/${requestId}/joiner-accept`, {
        method: 'POST',
        body: JSON.stringify({ matchId }),
      });
    } catch (err) {
      if (err?.status === 404 || err?.status === 405) return null;
      throw err;
    }
  },

  logMaskedCall: (requestId, payload) =>
    request(`/api/splits/${requestId}/masked-call`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  payParticipant: (requestId, payload) =>
    request(`/api/splits/${requestId}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reopenSplit: (requestId, mode) =>
    request(`/api/splits/${requestId}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),
  testIdempotencyReplay: (requestId) =>
    request(`/api/splits/${requestId}/idempotency-check`, { method: 'POST' }),
  advanceOrderStage: (orderId, targetStage = null) =>
    request(`/api/orders/${orderId}/advance`, {
      method: 'POST',
      body: JSON.stringify({ targetStage }),
    }),
  verifyOtp: (orderId, role, otp) =>
    request(`/api/orders/${orderId}/verify-otp`, {
      method: 'POST',
      body: JSON.stringify({ role, otp }),
    }),
  expireGracePeriod: (orderId) =>
    request(`/api/orders/${orderId}/grace/expire`, { method: 'POST' }),
  soloCollectAfterGrace: (orderId, collectorRole, otp) =>
    request(`/api/orders/${orderId}/grace/collect`, {
      method: 'POST',
      body: JSON.stringify({ collectorRole, otp }),
    }),
  resetDemo: () => request('/api/demo/reset', { method: 'POST' }),
};

export function subscribeEvents(handlers) {
  const source = new EventSource('/api/events');
  const bind = (event, fn) => {
    if (!fn) return;
    source.addEventListener(event, (e) => {
      try {
        fn(JSON.parse(e.data));
      } catch {
        // ignore malformed frame
      }
    });
  };

  bind('connected', handlers.onConnected);
  bind('state_update', handlers.onStateUpdate);
  bind('payment_update', handlers.onPaymentUpdate);
  bind('order_update', handlers.onOrderUpdate);
  bind('mcp_trace', handlers.onMcpTrace);
  bind('redis_lock_update', handlers.onLocksUpdate);
  bind('demo_reset', handlers.onDemoReset);

  source.onerror = () => {
    handlers.onError?.();
  };

  return () => source.close();
}