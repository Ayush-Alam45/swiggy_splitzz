import React from 'react';
import { ShieldCheck } from 'lucide-react';

const STATE_STYLES = {
  POSTED: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', label: 'Posted' },
  MATCH_SUGGESTED: { bg: 'bg-orange-50', text: 'text-swiggy-orangeDark', dot: 'bg-swiggy-orange', label: 'Match Suggested' },
  BOOKER_ACCEPTED: { bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500', label: 'Booker Accepted' },
  PAYMENT_PENDING: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Waiting for Both Payments' },
  BOTH_PAID_LOCKED: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Both Paid • Locked' },
  ORDER_PLACED: { bg: 'bg-emerald-50', text: 'text-swiggy-success', dot: 'bg-swiggy-success', label: 'Order Placed' },
  OUT_FOR_DELIVERY: { bg: 'bg-orange-50', text: 'text-swiggy-orangeDark', dot: 'bg-swiggy-orange', label: 'Out for Delivery' },
  COMPLETED: { bg: 'bg-emerald-50', text: 'text-swiggy-success', dot: 'bg-swiggy-success', label: 'Completed' },
  EXPIRED: { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400', label: 'Expired' },
  PAYMENT_FAILED_REFUNDED: { bg: 'bg-red-50', text: 'text-swiggy-error', dot: 'bg-swiggy-error', label: 'Payment Failed • Refunded' },
  CONFIRMED: { bg: 'bg-emerald-50', text: 'text-swiggy-success', dot: 'bg-swiggy-success', label: 'Confirmed' },
  PREPARING: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Preparing' },
  RIDER_ASSIGNED: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', label: 'Rider Assigned' },
  AT_PICKUP_POINT: { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500', label: 'At Pickup Point' },
  SUCCESS: { bg: 'bg-emerald-50', text: 'text-swiggy-success', dot: 'bg-swiggy-success', label: 'Paid' },
  PENDING: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Pending' },
  FAILED: { bg: 'bg-red-50', text: 'text-swiggy-error', dot: 'bg-swiggy-error', label: 'Failed' },
  REFUNDED: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', label: 'Auto-Refunded' },
};

export function StatusBadge({ state, label, pulse = false, className = '' }) {
  const style = STATE_STYLES[state] || {
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    dot: 'bg-slate-400',
    label: state || 'Unknown',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tracking-tight ${style.bg} ${style.text} ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${style.dot} ${pulse ? 'animate-pulse-soft' : ''}`}
        aria-hidden="true"
      />
      {label || style.label}
    </span>
  );
}

export function VerifiedBadge({ code, compact = false }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-swiggy-success border border-emerald-200/70">
      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
      <span>{compact ? 'Verified' : 'Verified Student ID'}</span>
      {code && !compact ? <span className="text-emerald-600/80 font-medium">• {code}</span> : null}
    </span>
  );
}

export function VegIndicator({ veg }) {
  return (
    <span
      className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-2 ${
        veg ? 'border-swiggy-success' : 'border-swiggy-error'
      }`}
      title={veg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={veg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span
        className={`h-2 w-2 rounded-full ${veg ? 'bg-swiggy-success' : 'bg-swiggy-error'}`}
      />
    </span>
  );
}
