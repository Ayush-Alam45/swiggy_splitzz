import React from 'react';
import {
  TrendingUp,
  Target,
  ShoppingBag,
  Truck,
  Clock,
  RotateCcw,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR, formatRelativeDate } from '../lib/format';

export function OpsDashboardView({ ops, onResetDemo, onInspectTrace, loading }) {
  if (!ops) return null;
  const { kpis, funnel, recentOrders } = ops;

  const kpiCards = [
    {
      label: 'Abandoned Sessions Converted',
      value: `${kpis.abandonedConverted}`,
      sub: `${kpis.abandonedConversionPct}% non-orders → orders`,
      icon: TrendingUp,
      accent: 'text-swiggy-orange bg-swiggy-orangeLight',
    },
    {
      label: 'Match Success Rate',
      value: `${kpis.matchSuccessRate}%`,
      sub: 'Verified same-campus peers',
      icon: Target,
      accent: 'text-swiggy-success bg-emerald-50',
    },
    {
      label: 'Avg. Basket Value Unlocked',
      value: formatINR(kpis.avgBasketUnlocked),
      sub: `vs. ${formatINR(kpis.avgCheapestSoloFallback)} cheapest solo fallback`,
      icon: ShoppingBag,
      accent: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Extra Delivery Cost',
      value: formatINR(kpis.extraDeliveryCost),
      sub: '1 restaurant • 1 rider • 1 drop',
      icon: Truck,
      accent: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Late Collection Rate',
      value: `${kpis.lateCollectionRate}%`,
      sub: '5-min grace period guardrail',
      icon: Clock,
      accent: 'text-amber-700 bg-amber-50',
    },
  ];

  const maxFunnel = funnel[0]?.count || 1;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Ops Header */}
      <div className="rounded-3xl bg-swiggy-charcoal p-6 text-white shadow-card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Food for Thought 2.0 • Unit Economics &amp; Impact
          </span>
          <h2 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight">
            Swiggy Ops &amp; Splitz Impact Dashboard
          </h2>
          <p className="mt-1 text-xs text-white/70">
            Live conversion funnel, basket expansion metrics, and MCP trace auditability across IIT Campus North.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onResetDemo}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-swiggy-orange hover:border-swiggy-orange disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Demo Data
        </button>
      </div>

      {/* KPI Strip */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-3xl border border-swiggy-border bg-white p-4 shadow-soft flex flex-col"
            >
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-3 text-[11px] font-semibold text-swiggy-muted leading-snug">
                {card.label}
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-swiggy-charcoal">
                {card.value}
              </p>
              <p className="mt-auto pt-1.5 text-[10px] font-medium text-swiggy-charcoalSoft/80">
                {card.sub}
              </p>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Funnel Visualization */}
        <section className="lg:col-span-5 rounded-3xl border border-swiggy-border bg-white p-5 shadow-card space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-swiggy-charcoal">
              Split Conversion Funnel
            </h3>
            <p className="text-xs text-swiggy-muted">
              Posted → Matched → Accepted → Both Paid → Placed → Collected
            </p>
          </div>

          <div className="space-y-3 pt-1">
            {funnel.map((step, idx) => {
              const widthPct = Math.max(16, Math.round((step.count / maxFunnel) * 100));
              const colors = [
                'from-[#282C3F] to-[#3D4152]',
                'from-[#FC8019] to-[#FF9B42]',
                'from-[#F97316] to-[#FB923C]',
                'from-[#F59E0B] to-[#FBBF24]',
                'from-[#10B981] to-[#34D399]',
                'from-[#1BA672] to-[#059669]',
              ];
              return (
                <div key={step.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-swiggy-charcoal">{step.stage}</span>
                    <span className="font-mono font-bold text-swiggy-charcoal">
                      {step.count}{' '}
                      <span className="text-[10px] font-medium text-swiggy-muted">
                        ({step.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-7 w-full rounded-xl bg-swiggy-cream p-1">
                    <div
                      className={`flex h-full items-center justify-end rounded-lg bg-gradient-to-r ${colors[idx % colors.length]} px-2.5 text-[10px] font-bold text-white transition-all duration-500`}
                      style={{ width: `${widthPct}%` }}
                    >
                      {step.pct}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Split Orders Table */}
        <section className="lg:col-span-7 rounded-3xl border border-swiggy-border bg-white p-5 shadow-card overflow-hidden">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-swiggy-charcoal">
                Recent Split Orders
              </h3>
              <p className="text-xs text-swiggy-muted">
                Click any trace link to inspect the exact Swiggy MCP call log
              </p>
            </div>
            <span className="rounded-full bg-swiggy-cream px-2.5 py-1 text-[11px] font-bold text-swiggy-charcoal">
              {recentOrders.length} orders
            </span>
          </div>

          <div className="overflow-x-auto thin-scroll">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-swiggy-border text-[10px] font-bold uppercase tracking-wider text-swiggy-muted">
                  <th className="pb-2.5 pr-3">Order / Dish</th>
                  <th className="pb-2.5 pr-3">Campus Gate</th>
                  <th className="pb-2.5 pr-3">Share Split</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5 text-right">MCP Trace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-swiggy-border/60">
                {recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-swiggy-cream/40 transition">
                    <td className="py-3 pr-3">
                      <p className="font-bold text-swiggy-charcoal">{o.dishName}</p>
                      <p className="text-[10px] text-swiggy-muted">
                        <span className="font-mono">{o.swiggyOrderRef}</span> • {formatRelativeDate(o.placedAt)}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-swiggy-charcoal">{o.pickupPoint}</p>
                      <p className="text-[10px] text-swiggy-muted">
                        {o.bookerName.split(' ')[0]} + {o.joinerName.split(' ')[0]}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-mono font-bold text-swiggy-charcoal">{o.shareSplit}</p>
                      <p className="text-[10px] text-swiggy-success font-semibold">
                        ₹0 extra fee
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge state={o.status} />
                      {o.soloCollectedBy ? (
                        <p className="mt-1 text-[9px] font-semibold text-amber-700">
                          Grace pickup
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectTrace(o.requestId)}
                        className="inline-flex items-center gap-1 rounded-lg bg-swiggy-charcoal px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-swiggy-orange transition"
                      >
                        <Activity className="h-3 w-3" />
                        Trace
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
