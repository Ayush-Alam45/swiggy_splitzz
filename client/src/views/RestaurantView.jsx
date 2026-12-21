// client/src/views/RestaurantView.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChefHat,
  MapPin,
  Store,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { api, subscribeEvents } from '../lib/api';
import { getName, matchesRestaurant } from '../lib/role';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR } from '../lib/format';

const NEXT_STAGE = { CONFIRMED: 'PREPARING', PREPARING: 'RIDER_ASSIGNED' };
const NEXT_LABEL = {
  CONFIRMED: 'Start Preparing',
  PREPARING: 'Mark Ready — Assign Rider',
};
const RESTAURANT_STAGES = ['CONFIRMED', 'PREPARING'];

export default function RestaurantView() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [error, setError] = useState(null);

  const myRestaurant = getName() || 'Biryani House';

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
      const activeOrder = snap?.active?.order;
      if (activeOrder) upsertOrder(activeOrder);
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
    () => orders.filter((o) => matchesRestaurant(o.restaurant, myRestaurant)),
    [orders, myRestaurant]
  );

  const handleAdvance = async (order) => {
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
        campus={myRestaurant}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-6 pb-16 space-y-5">
        <div className="rounded-3xl bg-swiggy-charcoal p-5 text-white shadow-card">
          <h2 className="font-display text-xl font-extrabold">
            {myRestaurant} • Kitchen Queue
          </h2>
          <p className="mt-1 text-xs text-white/75">
            Incoming split orders appear here in real time. Mark ready for pickup and a single rider will collect both shares.
          </p>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-swiggy-border bg-white p-12 text-center shadow-soft">
            <ChefHat className="mx-auto h-10 w-10 text-swiggy-orange/60" />
            <h3 className="mt-3 font-display text-lg font-bold">
              No orders for {myRestaurant} yet
            </h3>
            <p className="mt-1 text-sm text-swiggy-muted">
              When a student pair completes payment for a dish from your kitchen, their order will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const canAdvance = RESTAURANT_STAGES.includes(order.deliveryStage);
              const nextLabel = NEXT_LABEL[order.deliveryStage];
              return (
                <div
                  key={order.id}
                  className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-soft"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] text-swiggy-muted">
                          {order.swiggyOrderRef}
                        </span>
                        <StatusBadge state={order.deliveryStage} pulse={canAdvance} />
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-extrabold text-swiggy-charcoal">
                        {order.dishName}
                      </h3>
                      <p className="mt-1 text-xs text-swiggy-muted flex items-center gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-swiggy-orange" />
                          {order.pickupPoint}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Store className="h-3.5 w-3.5 text-swiggy-orange" />
                          {order.restaurant}
                        </span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-swiggy-muted font-bold">
                        Total
                      </p>
                      <p className="font-display text-xl font-extrabold text-swiggy-charcoal">
                        {formatINR(order.totalAmount)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-2xl bg-swiggy-cream p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-swiggy-muted">
                        Student A • {order.booker?.name}
                      </p>
                      <p className="mt-1 font-semibold text-swiggy-charcoal">
                        {formatINR(order.booker?.share)}
                      </p>
                      <p className="text-[11px] text-swiggy-muted">{order.booker?.upiApp}</p>
                    </div>
                    <div className="rounded-2xl bg-swiggy-cream p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-swiggy-muted">
                        Student B • {order.joiner?.name}
                      </p>
                      <p className="mt-1 font-semibold text-swiggy-charcoal">
                        {formatINR(order.joiner?.share)}
                      </p>
                      <p className="text-[11px] text-swiggy-muted">{order.joiner?.upiApp}</p>
                    </div>
                  </div>

                  {canAdvance ? (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleAdvance(order)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-swiggy-orange px-4 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-swiggy-orangeDark disabled:opacity-60"
                    >
                      {nextLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : order.deliveryStage === 'COMPLETED' ? (
                    <div className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-swiggy-success">
                      <CheckCircle2 className="h-4 w-4" />
                      Order Delivered
                    </div>
                  ) : (
                    <div className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Handed to Rider — no kitchen action needed
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-swiggy-border/70 bg-white/70 py-4 px-4 text-center text-[11px] text-swiggy-muted">
        <strong>Swiggy Splitz</strong> • Restaurant Partner
      </footer>
    </div>
  );
}