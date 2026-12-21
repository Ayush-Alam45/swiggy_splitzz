// client/src/views/PaymentView.jsx
import React, { useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Lock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Users,
  Wallet,
  Clock,
  Receipt,
  Sparkles,
  ArrowRight,
  Eye,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { formatCountdown, formatINR } from '../lib/format';

const UPI_APPS = [
  { id: 'GPay', label: 'Google Pay', dot: 'bg-blue-500' },
  { id: 'PhonePe', label: 'PhonePe', dot: 'bg-purple-600' },
  { id: 'Paytm', label: 'Paytm UPI', dot: 'bg-sky-500' },
];

function firstMatch(fullName, typed) {
  if (!fullName || !typed) return false;
  const a = String(fullName).trim().toLowerCase().split(/\s+/)[0];
  const b = String(typed).trim().toLowerCase().split(/\s+/)[0];
  return a === b;
}

export function PaymentView({
  request,
  payments,
  tickOffset,
  persona,
  myName,
  loading,
  onPay,
  onReopen,
  onGoToOrder,
  onTestIdempotency,
}) {
  const [myUpi, setMyUpi] = useState('GPay');
  const [simulateFail, setSimulateFail] = useState(false);

  if (!request || !request.costBreakdown) {
    return (
      <div className="rounded-3xl border border-dashed border-swiggy-border bg-white p-12 text-center shadow-soft">
        <Wallet className="mx-auto h-10 w-10 text-swiggy-orange/60" />
        <h3 className="mt-3 font-display text-lg font-bold">Payment Not Ready Yet</h3>
        <p className="mt-1 text-sm text-swiggy-muted">
          Accept a verified match first to consolidate fees and unlock dual UPI pre-checkout.
        </p>
      </div>
    );
  }

  const cost = request.costBreakdown;
  const bookerPay = payments.find((p) => p.role === 'booker');
  const joinerPay = payments.find((p) => p.role === 'joiner');
  const remainingTtl = Math.max(0, (request.lockTtlSeconds || 0) - tickOffset);
  const failedState = request.state === 'PAYMENT_FAILED_REFUNDED';
  const orderPlaced = ['ORDER_PLACED', 'OUT_FOR_DELIVERY', 'COMPLETED'].includes(
    request.state
  );

  // ─── Identity resolution ───
  const typed = (myName || '').trim();
  const bookerName = request.bookerName || bookerPay?.userName || '';
  const joinerName = request.joinerName || joinerPay?.userName || '';

  let isBooker;
  if (typed) {
    const mB = firstMatch(bookerName, typed);
    const mJ = firstMatch(joinerName, typed);
    if (mJ && !mB) isBooker = false;
    else isBooker = true;
  } else {
    isBooker = persona !== 'joiner';
  }

  const myRole = isBooker ? 'booker' : 'joiner';
  const myPayment = isBooker ? bookerPay : joinerPay;
  const otherPayment = isBooker ? joinerPay : bookerPay;
  const myAmount = isBooker ? cost.booker.total : cost.joiner.total;
  const otherAmount = isBooker ? cost.joiner.total : cost.booker.total;
  const myLabel = isBooker ? 'Student A • Booker' : 'Student B • Joiner';
  const otherLabel = isBooker ? 'Student B • Joiner' : 'Student A • Booker';
  const myNameOnPay = myPayment?.userName || (isBooker ? bookerName : joinerName) || myName || 'Student';
  const otherNameOnPay =
    otherPayment?.userName || (isBooker ? joinerName : bookerName) || 'Partner';

  const myPaid = myPayment?.status === 'SUCCESS';

  const handlePayMine = () => {
    onPay(myRole, myUpi, simulateFail);
  };

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Top banner */}
      <div className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-soft flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              state={request.state}
              label={
                request.state === 'PAYMENT_PENDING'
                  ? 'WAITING FOR BOTH PAYMENTS'
                  : undefined
              }
              pulse={request.state === 'PAYMENT_PENDING'}
            />
            <span className="rounded-full bg-swiggy-cream px-2.5 py-1 text-[11px] font-semibold text-swiggy-charcoal">
              Pay-First Escrow Lock
            </span>
            {myName ? (
              <span className="rounded-full bg-swiggy-charcoal px-2.5 py-1 text-[11px] font-semibold text-white">
                You: {myName} · {isBooker ? 'Student A' : 'Student B'}
              </span>
            ) : null}
          </div>
          <h2 className="mt-2 font-display text-xl font-extrabold text-swiggy-charcoal">
            Pay Your Share • {request.dishName}
          </h2>
          <p className="mt-1 text-xs text-swiggy-muted">
            Order is placed with <strong>{request.restaurant}</strong> ONLY after both upfront
            UPI payments succeed. You can only pay your own share.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-swiggy-charcoal px-4 py-3 text-white shrink-0">
          <Clock className="h-4 w-4 text-swiggy-orange" />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
              Pre-Checkout Lock TTL
            </p>
            <p className="font-mono text-lg font-bold leading-none mt-0.5 text-orange-300">
              {formatCountdown(remainingTtl)}
            </p>
          </div>
        </div>
      </div>

      {/* Failure banner */}
      {failedState ? (
        <div className="rounded-3xl border border-red-200 bg-red-50/90 p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-6 w-6 shrink-0 text-swiggy-error mt-0.5" />
            <div>
              <h3 className="font-display text-base font-bold text-red-900">
                Payment Failed — Automatic Refund &amp; Safe Reopen Triggered
              </h3>
              <p className="mt-1 text-xs text-red-800/85 leading-relaxed">
                No order was placed with the restaurant. Any captured payment has been
                automatically refunded via mock escrow, and the Redis joiner lock was safely
                released.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => onReopen('retry_payment')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-swiggy-orange px-4 py-2.5 text-xs font-bold text-white shadow-soft hover:bg-swiggy-orangeDark"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Payment Round
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => onReopen('find_new_partner')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-swiggy-charcoal bg-white px-4 py-2.5 text-xs font-bold text-swiggy-charcoal hover:bg-swiggy-cream"
            >
              <Users className="h-3.5 w-3.5" />
              Find New Partner
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Bill breakdown */}
        <section className="lg:col-span-5 rounded-3xl border border-swiggy-border bg-white p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-swiggy-charcoal flex items-center gap-2">
              <Receipt className="h-4 w-4 text-swiggy-orange" />
              Consolidated Group Bill
            </h3>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-swiggy-success">
              ₹0 Extra Fee
            </span>
          </div>

          <div className="space-y-2.5 text-sm border-b border-swiggy-border pb-4">
            <div className="flex justify-between">
              <span className="text-swiggy-muted">Dish Price ({request.dishName})</span>
              <span className="font-semibold">{formatINR(cost.dishPrice)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-swiggy-muted">GST &amp; Restaurant Charges</span>
              <span className="font-semibold">{formatINR(cost.gstAndCharges)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-swiggy-muted">Single-Drop Delivery Fee</span>
              <span className="font-semibold">{formatINR(cost.deliveryFee)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-dashed border-swiggy-border text-base font-extrabold text-swiggy-charcoal">
              <span>Total Cart Value</span>
              <span>{formatINR(cost.total)}</span>
            </div>
          </div>

          {/* Proportional split bar */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-swiggy-charcoal">
              Proportional Split by Share
            </p>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="bg-swiggy-orange transition-all duration-500"
                style={{ width: `${cost.bookerPercent}%` }}
              />
              <div
                className="bg-swiggy-success transition-all duration-500"
                style={{ width: `${cost.joinerPercent}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs pt-1">
              <div
                className={`rounded-2xl p-3 ${
                  isBooker
                    ? 'bg-swiggy-orangeLight/70 ring-2 ring-swiggy-orange/30'
                    : 'bg-swiggy-orangeLight/40'
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-swiggy-orangeDark">
                  Student A • {cost.bookerPercent}% {isBooker ? '· You' : ''}
                </span>
                <p className="font-display text-lg font-extrabold text-swiggy-charcoal mt-0.5">
                  {formatINR(cost.booker.total)}
                </p>
                <p className="text-[10px] text-swiggy-muted leading-snug">
                  Dish {formatINR(cost.booker.dishShare)} + GST{' '}
                  {formatINR(cost.booker.gstShare)} + Del{' '}
                  {formatINR(cost.booker.deliveryShare)}
                </p>
              </div>
              <div
                className={`rounded-2xl p-3 ${
                  !isBooker
                    ? 'bg-emerald-50/75 ring-2 ring-swiggy-success/30'
                    : 'bg-emerald-50/50'
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-swiggy-success">
                  Student B • {cost.joinerPercent}% {!isBooker ? '· You' : ''}
                </span>
                <p className="font-display text-lg font-extrabold text-swiggy-charcoal mt-0.5">
                  {formatINR(cost.joiner.total)}
                </p>
                <p className="text-[10px] text-swiggy-muted leading-snug">
                  Dish {formatINR(cost.joiner.dishShare)} + GST{' '}
                  {formatINR(cost.joiner.gstShare)} + Del{' '}
                  {formatINR(cost.joiner.deliveryShare)}
                </p>
              </div>
            </div>
          </div>

          {/* Idempotency key */}
          <div className="rounded-2xl bg-[#161925] p-3.5 text-white space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                <KeyRound className="h-3 w-3" />
                Order Idempotency Key
              </span>
              {orderPlaced ? (
                <button
                  type="button"
                  onClick={onTestIdempotency}
                  className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-white/20 transition"
                >
                  Test Retry Guard
                </button>
              ) : null}
            </div>
            <p className="font-mono text-[11px] text-white/90 break-all">
              {request.idempotencyOrderKey}
            </p>
            <p className="text-[10px] text-white/55">
              Retries never create duplicate restaurant orders.
            </p>
          </div>
        </section>

        {/* Right: My payment (active) + partner status (read-only) */}
        <section className="lg:col-span-7 space-y-4">
          {/* Simulate Failure Toggle Bar */}
          {!orderPlaced && !failedState && !myPaid ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-swiggy-warning" />
                <span>
                  <strong>Demo Safeguard Toggle:</strong> Simulate a declined UPI payment to
                  prove automatic refund &amp; reopen.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={simulateFail}
                onClick={() => setSimulateFail((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  simulateFail ? 'bg-swiggy-error' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    simulateFail ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ) : null}

          {/* Grid: MY card (active) + PARTNER card (read-only) */}
          <div className="grid gap-4 sm:grid-cols-2">
            {/* MY PAY CARD — active, controllable */}
            <ActivePayCard
              title={`${myLabel} · You`}
              userName={myNameOnPay}
              payment={myPayment}
              amount={myAmount}
              selectedUpi={myUpi}
              onSelectUpi={setMyUpi}
              accent={isBooker ? 'orange' : 'green'}
              disabled={loading || failedState || orderPlaced}
              simulateFail={simulateFail}
              onPay={handlePayMine}
            />

            {/* PARTNER CARD — read-only status view */}
            <PartnerStatusCard
              title={otherLabel}
              userName={otherNameOnPay}
              payment={otherPayment}
              amount={otherAmount}
              accent={isBooker ? 'green' : 'orange'}
            />
          </div>

          {orderPlaced ? (
            <div className="rounded-3xl bg-gradient-to-r from-swiggy-success to-emerald-600 p-5 text-white shadow-card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-7 w-7 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-base font-extrabold">
                    Both Payments Locked • Single Order Placed!
                  </h3>
                  <p className="text-xs text-white/85 mt-0.5">
                    <code className="font-mono">
                      mcp.order.confirmOrderIdempotent
                    </code>{' '}
                    confirmed your single restaurant order and issued dual OTPs.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onGoToOrder}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-swiggy-success shadow-soft hover:bg-emerald-50 transition"
              >
                Track Live Order
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-2xl border border-swiggy-border bg-white px-4 py-3 text-xs text-swiggy-muted">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-swiggy-orange" />
                Payments are verified through{' '}
                <code className="font-mono text-[11px] text-swiggy-charcoal">
                  mcp.upi.checkPaymentStatus
                </code>
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-swiggy-success">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero Risk
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   ActivePayCard — the logged-in student's own card.
   Full controls: UPI picker, Pay button, failure simulation.
   ───────────────────────────────────────────────────────────── */
function ActivePayCard({
  title,
  userName,
  payment,
  amount,
  selectedUpi,
  onSelectUpi,
  accent,
  disabled,
  simulateFail,
  onPay,
}) {
  const status = payment?.status || 'PENDING';
  const isPaid = status === 'SUCCESS';
  const isRefunded = status === 'REFUNDED';
  const isFailed = status === 'FAILED';

  const borderTone = isPaid
    ? 'border-swiggy-success ring-2 ring-swiggy-success/25'
    : accent === 'orange'
    ? 'border-swiggy-orange ring-2 ring-swiggy-orange/25'
    : 'border-swiggy-success ring-2 ring-swiggy-success/25';

  return (
    <div
      className={`flex flex-col rounded-3xl border bg-white p-5 shadow-soft transition ${borderTone}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-swiggy-orangeDark">
            {title}
          </p>
          <h3 className="mt-0.5 font-display text-base font-bold text-swiggy-charcoal">
            {userName}
          </h3>
        </div>
        <StatusBadge state={status} />
      </div>

      <div className="mt-4 rounded-2xl bg-swiggy-cream px-3.5 py-3 flex items-center justify-between">
        <span className="text-xs font-medium text-swiggy-muted">You Pay</span>
        <span className="font-display text-2xl font-extrabold text-swiggy-charcoal">
          {formatINR(amount)}
        </span>
      </div>

      {/* UPI selector */}
      <div className="mt-4 space-y-2">
        <p className="text-[11px] font-semibold text-swiggy-muted">Choose UPI App</p>
        <div className="grid grid-cols-3 gap-1.5">
          {UPI_APPS.map((app) => {
            const active = selectedUpi === app.id;
            return (
              <button
                key={app.id}
                type="button"
                disabled={isPaid || disabled}
                onClick={() => onSelectUpi(app.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[10px] font-bold transition ${
                  active
                    ? 'border-swiggy-charcoal bg-swiggy-charcoal text-white'
                    : 'border-swiggy-border bg-white text-swiggy-charcoal hover:border-swiggy-orange/40'
                } disabled:opacity-60`}
              >
                <span className={`h-2 w-2 rounded-full ${app.dot}`} />
                {app.id}
              </button>
            );
          })}
        </div>
      </div>

      {payment?.idempotencyKey ? (
        <p
          className="mt-3 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-600"
          title={payment.idempotencyKey}
        >
          key: {payment.idempotencyKey}
        </p>
      ) : null}

      {isPaid && payment?.upiRef ? (
        <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800">
          ✓ You paid via {payment.upiApp} • Ref{' '}
          <span className="font-mono">{payment.upiRef}</span>
        </div>
      ) : null}
      {isRefunded && payment?.refundRef ? (
        <div className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-[11px] font-medium text-blue-800">
          ↩ Auto-refunded {formatINR(payment.amount)} • Ref{' '}
          <span className="font-mono">{payment.refundRef}</span>
        </div>
      ) : null}
      {isFailed ? (
        <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[11px] font-medium text-red-800">
          ✕ {payment.failureReason || 'Payment declined'}
        </div>
      ) : null}

      <button
        type="button"
        disabled={isPaid || disabled}
        onClick={onPay}
        className={`mt-auto pt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 font-display text-xs font-bold text-white shadow-soft transition disabled:opacity-60 ${
          isPaid
            ? 'bg-swiggy-success'
            : simulateFail
            ? 'bg-swiggy-error hover:brightness-105'
            : accent === 'orange'
            ? 'bg-swiggy-orange hover:bg-swiggy-orangeDark'
            : 'bg-swiggy-success hover:bg-emerald-700'
        }`}
      >
        {isPaid ? (
          <>
            <CheckCircle2 className="h-4 w-4" />
            Paid &amp; Locked
          </>
        ) : simulateFail ? (
          <>
            <AlertTriangle className="h-4 w-4" />
            Simulate Fail ({formatINR(amount)})
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5" />
            Pay {formatINR(amount)} via {selectedUpi}
          </>
        )}
      </button>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   PartnerStatusCard — read-only view of the other student.
   No UPI selector, no Pay button — just status.
   ───────────────────────────────────────────────────────────── */
function PartnerStatusCard({ title, userName, payment, amount, accent }) {
  const status = payment?.status || 'PENDING';
  const isPaid = status === 'SUCCESS';
  const isRefunded = status === 'REFUNDED';
  const isFailed = status === 'FAILED';
  const isPending = !isPaid && !isFailed && !isRefunded;

  const ring = isPaid
    ? 'border-swiggy-success bg-emerald-50/40'
    : isFailed
    ? 'border-red-200 bg-red-50/40'
    : isRefunded
    ? 'border-blue-200 bg-blue-50/40'
    : 'border-swiggy-border bg-white';

  return (
    <div
      className={`flex flex-col rounded-3xl border p-5 shadow-soft transition ${ring}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-swiggy-muted flex items-center gap-1">
            <Eye className="h-3 w-3" />
            {title} · Read only
          </p>
          <h3 className="mt-0.5 font-display text-base font-bold text-swiggy-charcoal">
            {userName}
          </h3>
        </div>
        <StatusBadge state={status} />
      </div>

      <div className="mt-4 rounded-2xl bg-swiggy-cream px-3.5 py-3 flex items-center justify-between">
        <span className="text-xs font-medium text-swiggy-muted">Their Share</span>
        <span className="font-display text-2xl font-extrabold text-swiggy-charcoal">
          {formatINR(amount)}
        </span>
      </div>

      {/* Status message — clear, non-interactive */}
      {isPending ? (
        <div className="mt-4 rounded-2xl border border-dashed border-amber-200 bg-amber-50/70 px-3.5 py-3">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
            <Clock className="h-3.5 w-3.5" />
            Waiting for {userName} to pay…
          </p>
          <p className="mt-1 text-[11px] text-amber-800/80 leading-snug">
            You can't pay on their behalf. They'll be notified in their own app to complete
            their share.
          </p>
        </div>
      ) : null}

      {isPaid ? (
        <div className="mt-4 rounded-2xl bg-emerald-50 px-3.5 py-3">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-swiggy-success">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {userName} paid {formatINR(amount)}
          </p>
          {payment?.upiApp ? (
            <p className="mt-1 text-[11px] text-emerald-800/80">
              via {payment.upiApp}
              {payment.upiRef ? (
                <>
                  {' '}
                  • Ref <span className="font-mono">{payment.upiRef}</span>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : null}

      {isFailed ? (
        <div className="mt-4 rounded-2xl bg-red-50 px-3.5 py-3">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-800">
            <AlertTriangle className="h-3.5 w-3.5" />
            {userName}'s payment failed
          </p>
          <p className="mt-1 text-[11px] text-red-800/80">
            {payment?.failureReason || 'Payment declined'}
          </p>
        </div>
      ) : null}

      {isRefunded ? (
        <div className="mt-4 rounded-2xl bg-blue-50 px-3.5 py-3">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-800">
            <RotateCcw className="h-3.5 w-3.5" />
            {userName}'s payment auto-refunded
          </p>
          {payment?.refundRef ? (
            <p className="mt-1 text-[11px] text-blue-800/80">
              Ref <span className="font-mono">{payment.refundRef}</span>
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Locked footer — no controls */}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-center gap-1.5 rounded-xl border border-swiggy-border bg-swiggy-cream/40 px-3 py-2 text-[10px] font-semibold text-swiggy-muted">
          <Lock className="h-3 w-3" />
          Only {userName} can pay this share
        </div>
      </div>
    </div>
  );
}