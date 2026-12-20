import React from 'react';
import {
  Activity,
  Bike,
  BarChart3,
  User,
  Users,
  Wifi,
  WifiOff,
  Flame,
} from 'lucide-react';

export const PERSONAS = [
  {
    key: 'booker',
    label: 'Student A',
    sub: 'Aarav • Booker',
    meta: 'Gate 1 • ₹50',
    icon: User,
    color: 'bg-swiggy-orange text-white',
  },
  {
    key: 'joiner',
    label: 'Student B',
    sub: 'Priya • Joiner',
    meta: 'Gate 1 • ₹60',
    icon: Users,
    color: 'bg-swiggy-success text-white',
  },
  {
    key: 'rider',
    label: 'Delivery',
    sub: 'Ravi • Rider',
    meta: '1 Drop • Dual OTP',
    icon: Bike,
    color: 'bg-blue-600 text-white',
  },
  {
    key: 'ops',
    label: 'Swiggy Ops',
    sub: 'Impact Dashboard',
    meta: 'KPIs & Funnel',
    icon: BarChart3,
    color: 'bg-swiggy-charcoal text-white',
  },
];

export function Navbar({
  persona,
  onPersonaChange,
  mcpCount,
  lockCount,
  onToggleMcp,
  sseConnected,
  campus,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-swiggy-border/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-6">
        {/* Brand mark */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-swiggy-orange to-[#FF9B42] text-white shadow-glow">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-extrabold tracking-tight text-swiggy-charcoal leading-none">
                  Swiggy <span className="text-swiggy-orange">Splitz</span>
                </h1>
                <span className="rounded-full bg-swiggy-orangeLight px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-swiggy-orangeDark">
                  Team Zestack
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-swiggy-muted">
                <span>{campus || 'IIT Campus North'}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  {sseConnected ? (
                    <>
                      <Wifi className="h-3 w-3 text-swiggy-success" aria-hidden="true" />
                      <span className="text-swiggy-success font-semibold">Live</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3 text-swiggy-warning" aria-hidden="true" />
                      <span className="text-swiggy-warning">Syncing</span>
                    </>
                  )}
                </span>
              </p>
            </div>
          </div>

          {/* Mobile MCP Drawer Button */}
          <button
            type="button"
            onClick={onToggleMcp}
            className="inline-flex lg:hidden items-center gap-1.5 rounded-xl bg-swiggy-charcoal px-3 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-swiggy-charcoalSoft"
          >
            <Activity className="h-3.5 w-3.5 text-swiggy-orange" aria-hidden="true" />
            <span>MCP</span>
            <span className="rounded-full bg-swiggy-orange px-1.5 py-0.5 text-[10px] font-bold text-white">
              {mcpCount}
            </span>
          </button>
        </div>

        {/* Role / Persona Switcher */}
        <nav
          aria-label="Demo persona switcher"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0 thin-scroll"
        >
          {PERSONAS.map((item) => {
            const Icon = item.icon;
            const active = persona === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onPersonaChange(item.key)}
                className={`group flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-all duration-150 ${
                  active
                    ? 'border-swiggy-charcoal bg-swiggy-charcoal text-white shadow-soft'
                    : 'border-swiggy-border bg-swiggy-cream/60 text-swiggy-charcoal hover:border-swiggy-orange/50 hover:bg-white'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                    active ? 'bg-swiggy-orange text-white' : 'bg-white text-swiggy-charcoal shadow-sm'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="leading-tight">
                  <span className="block text-xs font-bold">{item.label}</span>
                  <span
                    className={`block text-[10px] ${
                      active ? 'text-white/75' : 'text-swiggy-muted'
                    }`}
                  >
                    {item.sub}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Desktop MCP & Redis Drawer Trigger */}
        <button
          type="button"
          onClick={onToggleMcp}
          className="hidden lg:inline-flex items-center gap-2 rounded-xl border border-swiggy-charcoal bg-swiggy-charcoal px-3.5 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-swiggy-charcoalSoft"
        >
          <Activity className="h-4 w-4 text-swiggy-orange" aria-hidden="true" />
          <span>MCP &amp; Redis</span>
          <span className="flex items-center gap-1">
            <span className="rounded-full bg-swiggy-orange px-2 py-0.5 text-[10px] font-bold">
              {mcpCount}
            </span>
            {lockCount > 0 ? (
              <span className="rounded-full bg-swiggy-success/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                {lockCount} lock{lockCount > 1 ? 's' : ''}
              </span>
            ) : null}
          </span>
        </button>
      </div>
    </header>
  );
}
