export const SPLIT_STATES = {
  POSTED: 'POSTED',
  MATCH_SUGGESTED: 'MATCH_SUGGESTED',
  BOOKER_ACCEPTED: 'BOOKER_ACCEPTED',
  PAYMENT_PENDING: 'PAYMENT_PENDING',
  BOTH_PAID_LOCKED: 'BOTH_PAID_LOCKED',
  ORDER_PLACED: 'ORDER_PLACED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  COMPLETED: 'COMPLETED',
  EXPIRED: 'EXPIRED',
  PAYMENT_FAILED_REFUNDED: 'PAYMENT_FAILED_REFUNDED',
};

export const DELIVERY_STAGES = [
  'CONFIRMED',
  'PREPARING',
  'RIDER_ASSIGNED',
  'OUT_FOR_DELIVERY',
  'AT_PICKUP_POINT',
  'COMPLETED',
];

const ALLOWED_TRANSITIONS = {
  POSTED: ['MATCH_SUGGESTED', 'EXPIRED'],
  MATCH_SUGGESTED: ['MATCH_SUGGESTED', 'BOOKER_ACCEPTED', 'EXPIRED'],
  BOOKER_ACCEPTED: ['PAYMENT_PENDING', 'MATCH_SUGGESTED', 'EXPIRED'],
  PAYMENT_PENDING: ['BOTH_PAID_LOCKED', 'PAYMENT_FAILED_REFUNDED', 'EXPIRED'],
  BOTH_PAID_LOCKED: ['ORDER_PLACED', 'PAYMENT_FAILED_REFUNDED'],
  ORDER_PLACED: ['OUT_FOR_DELIVERY', 'COMPLETED'],
  OUT_FOR_DELIVERY: ['COMPLETED'],
  COMPLETED: [],
  EXPIRED: ['POSTED', 'MATCH_SUGGESTED'],
  PAYMENT_FAILED_REFUNDED: ['MATCH_SUGGESTED', 'PAYMENT_PENDING'],
};

export function assertTransition(fromState, toState) {
  const allowed = ALLOWED_TRANSITIONS[fromState] || [];
  if (!allowed.includes(toState)) {
    const err = new Error(`Invalid state transition: ${fromState} → ${toState}`);
    err.status = 409;
    err.code = 'INVALID_STATE_TRANSITION';
    throw err;
  }
}

export function createAuditEntry(from, to, actor, note) {
  return {
    at: new Date().toISOString(),
    from: from || null,
    to,
    actor,
    note,
  };
}
