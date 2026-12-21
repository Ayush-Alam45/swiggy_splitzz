// client/src/views/RiderView.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  MapPin,
  Store,
  KeyRound,
  CheckCircle2,
  Loader2,
  ArrowRight,
  PhoneCall,
} from 'lucide-react';
import { api, subscribeEvents } from '../lib/api';
import { getName, matchesFirst } from '../lib/role';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { RouteMap } from '../components/RouteMap';
import { formatINR } from '../lib/format';

const NEXT_STAGE = {
  RIDER_ASSIGNED: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'AT_PICKUP_POINT',
};
const NEXT_LABEL = {
  RIDER_ASSIGNED: 'Picked Up from Restaurant',
  OUT_FOR_DELIVERY: 'Arrived at Hostel Gate',
};

export default function RiderView() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [error, setError] = useState(null);
  const [otpA, setOtpA] = useState('');
  const [otpB, setOtpB] = useState('');

  const myName = getName() || 'Ravi';

  const upsertOrder = useCallback((order) => {
    if (!order) return;
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === order.id);
      return exists ? prev.map((o) => (o.id === order.id ? order : o)) : [order, ...prev];
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const snap = await api.getBootstrap();
      const order = snap?.active?.order;
      if (order) upsertOrder(order);
    } catch (err) {
      setError(err.message);
    }
  }, [upsertOrder]);

  useEffect(() => {
    refresh().finally(() => setBootstrapping(false));
  }, [refresh]);

  useEffect(() => {
    const unsub = subscribeEvents({
      onConnected: () => setConnected(true),
      onError: () => setConnected(false),
      onOrderUpdate: (snap) => upsertOrder(snap?.order),
      onStateUpdate: (snap) => upsertOrder(snap?.order),
    });
    return unsub;
  }, [upsertOrder]);

  const filteredOrders = useMemo(
    () => orders.filter((o) => matchesFirst(o.riderName, myName)),
    [orders, myName]
  );

  const advance = async (order) => {
    const next = NEXT_STAGE[order.deliveryStage];
    if (!next) return;
    setLoading(true);
    setError(null);
    try {
      await api.advanceOrderStage(order.id, next);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verify = async (order, role, otp) => {
    setLoading(true);
    setError(null);
    try {
      await api.verifyOtp(order.id, role, otp);
      if (role === 'booker') setOtpA('');
      else setOtpB('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-swiggy-cream">
        <Loader2 className="h-8 w-8 animate-spin text-swiggy-orange" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-swiggy-cream flex flex-col">
      <Navbar
        mcpCount={0}
        lockCount={0}
        onToggleMcp={() => {}}
        sseConnected={connected}
        campus={`${myName} • On Route`}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-6 pb-16 space-y-5">
        <div className="rounded-3xl bg-swiggy-charcoal p-5 text-white shadow-card">
          <h2 className="font-display text-xl font-extrabold">
            {myName} • Delivery Queue
          </h2>
          <p className="mt-1 text-xs text-white/75">
            Orders appear here once the restaurant marks them ready. Verify both student OTPs at the hostel gate to complete.
          </p>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-swiggy-border bg-white p-12 text-center shadow-soft">
            <Bike className="mx-auto h-10 w-10 text-blue-600/60" />
            <h3 className="mt-3 font-display text-lg font-bold">
              No deliveries for {myName} yet
            </h3>
            <p className="mt-1 text-sm text-swiggy-muted">
              Wait for the restaurant to mark an order ready for pickup.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const canAdvance = NEXT_STAGE[order.deliveryStage];
              const nextLabel = NEXT_LABEL[order.deliveryStage];
              const atGate = order.deliveryStage === 'AT_PICKUP_POINT';
              const completed = order.deliveryStage === 'COMPLETED';
              const bookerCollected = order.booker?.collected;
              const joinerCollected = order.joiner?.collected;

              return (
                <div
                  key={order.id}
                  className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-soft space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] text-swiggy-muted">
                          {order.swiggyOrderRef}
                        </span>
                        <StatusBadge state={order.deliveryStage} pulse={!completed} />
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-extrabold text-swiggy-charcoal">
                        {order.dishName} • {formatINR(order.totalAmount)}
                      </h3>
                      <p className="mt-1 text-xs text-swiggy-muted flex items-center gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Store className="h-3.5 w-3.5 text-swiggy-orange" />
                          {order.restaurant}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-emerald-500" />
                          {order.pickupPoint}
                        </span>
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                      <PhoneCall className="h-3 w-3" /> Masked Call
                    </span>
                  </div>

                  {/* Live route map */}
                  <RouteMap
                    size="lg"
                    restaurant={order.restaurant}
                    pickupPoint={order.pickupPoint}
                    deliveryStage={order.deliveryStage}
                    riderName={myName}
                  />

                  {canAdvance ? (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => advance(order)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-swiggy-orange px-4 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-swiggy-orangeDark disabled:opacity-60"
                    >
                      {nextLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : null}

                  {completed ? (
                    <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-swiggy-success">
                      <CheckCircle2 className="h-4 w-4" /> Order Completed
                    </div>
                  ) : null}

                  {atGate && !completed ? (
                    <div className="space-y-3">
                      <h4 className="font-display text-sm font-bold text-swiggy-charcoal flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-swiggy-orange" />
                        Dual OTP Handover
                      </h4>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <OtpBox
                          label={`Student A • ${order.booker?.name}`}
                          collected={bookerCollected}
                          value={otpA}
                          onChange={setOtpA}
                          onVerify={() => verify(order, 'booker', otpA || order.booker?.otp)}
                          disabled={loading}
                          accent="orange"
                        />
                        <OtpBox
                          label={`Student B • ${order.joiner?.name}`}
                          collected={joinerCollected}
                          value={otpB}
                          onChange={setOtpB}
                          onVerify={() => verify(order, 'joiner', otpB || order.joiner?.otp)}
                          disabled={loading}
                          accent="green"
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-swiggy-border/70 bg-white/70 py-4 px-4 text-center text-[11px] text-swiggy-muted">
        <strong>Swiggy Splitz</strong> • Rider
      </footer>
    </div>
  );
}

function OtpBox({ label, collected, value, onChange, onVerify, disabled, accent }) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        collected ? 'border-swiggy-success bg-emerald-50/50' : 'border-swiggy-border bg-white'
      }`}
    >
      <p className="text-[10px] font-bold uppercase tracking-wider text-swiggy-muted">{label}</p>
      {collected ? (
        <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-swiggy-success">
          <CheckCircle2 className="h-4 w-4" /> Verified
        </p>
      ) : (
        <>
          <input
            type="text"
            maxLength={4}
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter 4-digit OTP"
            className="mt-2 w-full rounded-xl border border-swiggy-border bg-swiggy-cream/50 px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-swiggy-charcoal outline-none focus:border-swiggy-orange focus:bg-white"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={onVerify}
            className={`mt-2 w-full rounded-xl py-2 text-xs font-bold text-white transition disabled:opacity-50 ${
              accent === 'orange'
                ? 'bg-swiggy-orange hover:bg-swiggy-orangeDark'
                : 'bg-swiggy-success hover:bg-emerald-700'
            }`}
          >
            Verify OTP
          </button>
        </>
      )}
    </div>
  );
}