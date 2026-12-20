import React, { useState } from 'react';
import {
  Bike,
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  PackageCheck,
  ShieldAlert,
  FastForward,
  PhoneCall,
  ArrowRight,
  ScrollText,
  ChefHat,
  Store,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { formatCountdown, formatINR, formatShortTime } from '../lib/format';

const STAGES = [
  { key: 'CONFIRMED', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'PREPARING', label: 'Preparing', icon: ChefHat },
  { key: 'RIDER_ASSIGNED', label: 'Rider Assigned', icon: Bike },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', icon: PackageCheck },
  { key: 'AT_PICKUP_POINT', label: 'At Pickup Point', icon: MapPin },
  { key: 'COMPLETED', label: 'Completed', icon: CheckCircle2 },
];

export function LiveOrderView({
  request,
  order,
  tickOffset,
  persona,
  loading,
  onAdvanceStage,
  onVerifyOtp,
  onExpireGrace,
  onSoloCollect,
  onOpenTrace,
}) {
  const [otpInputA, setOtpInputA] = useState('');
  const [otpInputB, setOtpInputB] = useState('');
  const [graceOtp, setGraceOtp] = useState('');

  if (!order) {
    return (
      <div className="rounded-3xl border border-dashed border-swiggy-border bg-white p-12 text-center shadow-soft">
        <Bike className="mx-auto h-10 w-10 text-swiggy-orange/60" />
        <h3 className="mt-3 font-display text-lg font-bold">No Live Order Placed Yet</h3>
        <p className="mt-1 text-sm text-swiggy-muted">
          Complete both upfront UPI payments to confirm a single restaurant order and generate dual OTPs.
        </p>
      </div>
    );
  }

  const currentIdx = STAGES.findIndex((s) => s.key === order.deliveryStage);
  const isAtPickup = order.deliveryStage === 'AT_PICKUP_POINT';
  const isCompleted = order.deliveryStage === 'COMPLETED';
  const graceRemaining = isAtPickup && !order.gracePeriodExpired
    ? Math.max(0, (order.graceTtlSeconds || 0) - tickOffset)
    : 0;
  const graceUnlocked = isAtPickup && (order.gracePeriodExpired || graceRemaining === 0);
  const isRiderView = persona === 'rider';

  const nextStageLabel =
    currentIdx >= 0 && currentIdx < STAGES.length - 1
      ? `Advance to "${STAGES[currentIdx + 1].label}"`
      : null;

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Single-Drop Banner */}
      <div className="rounded-3xl bg-swiggy-charcoal p-5 text-white shadow-card flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-swiggy-orange px-3 py-1 text-[11px] font-bold text-white">
              1 Restaurant Prep • 1 Rider • 1 Hostel Gate Drop
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
              {order.swiggyOrderRef}
            </span>
          </div>
          <h2 className="mt-2.5 font-display text-xl font-extrabold">
            {order.dishName} <span className="text-white/60 font-medium text-base">• {formatINR(order.totalAmount)}</span>
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-white/75">
            <span className="inline-flex items-center gap-1">
              <Store className="h-3.5 w-3.5 text-swiggy-orange" />
              {order.restaurant}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              {order.pickupPoint}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
              Extra Delivery Cost: ₹0
            </span>
          </p>
        </div>

        <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
          <StatusBadge state={order.deliveryStage} pulse={!isCompleted} />
          <button
            type="button"
            onClick={() => onOpenTrace(request?.id)}
            className="text-[11px] font-semibold text-orange-300 underline hover:text-white transition"
          >
            Inspect MCP Order Trace
          </button>
        </div>
      </div>

      {/* 6-Stage Delivery Timeline */}
      <section className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-soft space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-swiggy-charcoal">
              Live Order Timeline
            </h3>
            <p className="text-xs text-swiggy-muted">
              Rider: <strong>{order.riderName}</strong> ({order.riderVehicle})
            </p>
          </div>
          {nextStageLabel && !isCompleted ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => onAdvanceStage(order.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-swiggy-orange px-4 py-2 text-xs font-bold text-white shadow-soft transition hover:bg-swiggy-orangeDark disabled:opacity-60"
            >
              {nextStageLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-swiggy-success">
              <CheckCircle2 className="h-4 w-4" />
              Order Completed
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const done = idx < currentIdx || isCompleted;
            const active = idx === currentIdx && !isCompleted;

            return (
              <div
                key={stage.key}
                className={`rounded-2xl border p-3 text-center transition ${
                  active
                    ? 'border-swiggy-orange bg-swiggy-orangeLight/75 shadow-sm'
                    : done
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-swiggy-border/70 bg-slate-50/60 opacity-55'
                }`}
              >
                <div
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-xl ${
                    active
                      ? 'bg-swiggy-orange text-white animate-pulse-soft'
                      : done
                      ? 'bg-swiggy-success text-white'
                      : 'bg-white text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <p className="mt-2 text-[11px] font-bold text-swiggy-charcoal leading-tight">
                  {stage.label}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dual OTP Cards (Student View vs Delivery Partner Verification View) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-swiggy-charcoal flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-swiggy-orange" />
              Dual OTP Handover {isRiderView ? '(Rider Verification Mode)' : '(Student Codes)'}
            </h3>
            <span className="rounded-full bg-swiggy-cream px-2.5 py-0.5 text-[10px] font-bold text-swiggy-muted">
              1 drop • 0 extra stops
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <OtpCard
              roleLabel="Student A • Booker"
              participant={order.booker}
              accent="orange"
              highlighted={persona === 'booker'}
              isRiderView={isRiderView}
              otpValue={otpInputA}
              onOtpChange={setOtpInputA}
              onVerify={() => onVerifyOtp(order.id, 'booker', otpInputA || order.booker.otp)}
              disabled={loading || isCompleted}
            />
            <OtpCard
              roleLabel="Student B • Joiner"
              participant={order.joiner}
              accent="green"
              highlighted={persona === 'joiner'}
              isRiderView={isRiderView}
              otpValue={otpInputB}
              onOtpChange={setOtpInputB}
              onVerify={() => onVerifyOtp(order.id, 'joiner', otpInputB || order.joiner.otp)}
              disabled={loading || isCompleted}
            />
          </div>

          {/* 5-Minute Grace Period Panel */}
          <div
            className={`rounded-3xl border p-5 transition ${
              graceUnlocked
                ? 'border-amber-300 bg-amber-50'
                : 'border-swiggy-border bg-white shadow-soft'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                    graceUnlocked ? 'bg-swiggy-warning text-white' : 'bg-swiggy-cream text-swiggy-orange'
                  }`}
                >
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-display text-sm font-bold text-swiggy-charcoal">
                    Late Collection Grace Period (5 Minutes)
                  </h4>
                  <p className="mt-0.5 text-xs text-swiggy-muted leading-relaxed">
                    {order.soloCollectedBy
                      ? `Completed via grace protocol: ${order.soloCollectedBy} collected both portions after OTP verification.`
                      : isAtPickup
                      ? graceUnlocked
                        ? 'Grace period expired! Present student can verify their OTP to collect the full order safely.'
                        : 'Rider waits up to 5 minutes at the hostel gate so one absent student never delays the other.'
                      : 'Activates automatically once the rider reaches the hostel gate pickup point.'}
                  </p>
                </div>
              </div>

              {isAtPickup && !isCompleted ? (
                <div className="flex items-center gap-2">
                  <div className="rounded-xl bg-swiggy-charcoal px-3 py-1.5 text-white font-mono text-sm font-bold flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-swiggy-orange" />
                    {formatCountdown(graceRemaining)}
                  </div>
                  {!graceUnlocked ? (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => onExpireGrace(order.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-100 px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-200 transition"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      Demo: Skip 5m
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {graceUnlocked && !isCompleted ? (
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  type="text"
                  maxLength={4}
                  value={graceOtp}
                  onChange={(e) => setGraceOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder={`Enter Student B OTP (${order.joiner.otp})`}
                  className="flex-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-swiggy-charcoal outline-none focus:ring-2 focus:ring-swiggy-orange/40"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onSoloCollect(order.id, 'joiner', graceOtp || order.joiner.otp)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-swiggy-charcoal px-4 py-2.5 text-xs font-bold text-white hover:bg-swiggy-charcoalSoft transition"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Allow Student B Solo Pickup
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right: Rider Summary & Audit Trail */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-soft">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                <Bike className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                  Delivery Partner Assigned
                </p>
                <h4 className="font-display text-base font-bold text-swiggy-charcoal">
                  {order.riderName}
                </h4>
                <p className="text-[11px] text-swiggy-muted truncate">{order.riderVehicle}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                <PhoneCall className="h-3 w-3" />
                Masked
              </span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-swiggy-cream p-2.5">
                <p className="font-display text-sm font-extrabold text-swiggy-charcoal">1</p>
                <p className="text-[10px] text-swiggy-muted">Pickup</p>
              </div>
              <div className="rounded-xl bg-swiggy-cream p-2.5">
                <p className="font-display text-sm font-extrabold text-swiggy-charcoal">1</p>
                <p className="text-[10px] text-swiggy-muted">Drop</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-2.5">
                <p className="font-display text-sm font-extrabold text-swiggy-success">₹0</p>
                <p className="text-[10px] text-swiggy-muted">Extra Cost</p>
              </div>
            </div>
          </div>

          {/* Audit Log */}
          <div className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-soft">
            <h4 className="font-display text-sm font-bold text-swiggy-charcoal flex items-center gap-2 mb-3">
              <ScrollText className="h-4 w-4 text-swiggy-orange" />
              State &amp; Handover Audit Log
            </h4>
            <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1 thin-scroll">
              {[...(order.auditLog || [])].reverse().map((entry, i) => (
                <div
                  key={`${entry.at}-${i}`}
                  className="rounded-xl bg-swiggy-cream/65 px-3 py-2 text-xs border border-swiggy-border/60"
                >
                  <div className="flex items-center justify-between text-[10px] text-swiggy-muted">
                    <span className="font-bold text-swiggy-charcoal">{entry.actor}</span>
                    <span className="font-mono">{formatShortTime(entry.at)}</span>
                  </div>
                  <p className="mt-0.5 text-swiggy-charcoalSoft leading-snug">{entry.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OtpCard({
  roleLabel,
  participant,
  accent,
  highlighted,
  isRiderView,
  otpValue,
  onOtpChange,
  onVerify,
  disabled,
}) {
  const collected = Boolean(participant?.collected);
  const borderClass = collected
    ? 'border-swiggy-success bg-emerald-50/40'
    : highlighted
    ? accent === 'orange'
      ? 'border-swiggy-orange ring-2 ring-swiggy-orange/25 bg-white'
      : 'border-swiggy-success ring-2 ring-swiggy-success/25 bg-white'
    : 'border-swiggy-border bg-white';

  return (
    <div className={`rounded-3xl border p-5 shadow-soft transition ${borderClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-swiggy-muted">
            {roleLabel}
          </p>
          <h4 className="mt-0.5 font-display text-base font-bold text-swiggy-charcoal">
            {participant?.name}
          </h4>
          <p className="text-[11px] text-swiggy-muted">
            Paid {formatINR(participant?.share)} via {participant?.upiApp}
          </p>
        </div>
        {collected ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-swiggy-success px-2.5 py-1 text-[10px] font-bold text-white">
            <CheckCircle2 className="h-3 w-3" />
            Collected
          </span>
        ) : (
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">
            Pending
          </span>
        )}
      </div>

      {/* Prominent 4-digit OTP code */}
      <div className="mt-4 rounded-2xl bg-swiggy-charcoal py-3.5 text-center text-white">
        <span className="block text-[10px] font-semibold uppercase tracking-widest text-white/55">
          Delivery OTP
        </span>
        <span className="mt-1 block font-mono text-3xl font-extrabold tracking-[0.28em] text-orange-300">
          {participant?.otp}
        </span>
      </div>

      {collected ? (
        <p className="mt-3 text-center text-[11px] font-semibold text-swiggy-success">
          {participant?.collectedViaGrace
            ? 'Handed over via grace-period solo pickup'
            : `OTP verified at ${formatShortTime(participant?.collectedAt)}`}
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <input
            type="text"
            maxLength={4}
            value={otpValue}
            onChange={(e) => onOtpChange(e.target.value.replace(/\D/g, ''))}
            placeholder={isRiderView ? 'Enter student OTP' : `Type ${participant?.otp} to verify`}
            className="w-full rounded-xl border border-swiggy-border bg-swiggy-cream/50 px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-swiggy-charcoal outline-none focus:border-swiggy-orange focus:bg-white"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={onVerify}
            className={`w-full rounded-xl py-2.5 text-xs font-bold text-white transition disabled:opacity-50 ${
              accent === 'orange'
                ? 'bg-swiggy-orange hover:bg-swiggy-orangeDark'
                : 'bg-swiggy-success hover:bg-emerald-700'
            }`}
          >
            Verify OTP &amp; Hand Over
          </button>
        </div>
      )}
    </div>
  );
}
