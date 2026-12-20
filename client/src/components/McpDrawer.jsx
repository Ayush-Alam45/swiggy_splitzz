import React, { useState } from 'react';
import {
  X,
  Activity,
  Lock,
  Database,
  Clock,
  ChevronDown,
  ChevronRight,
  Zap,
  RotateCcw,
  KeyRound,
  Filter,
} from 'lucide-react';
import { formatCountdown, formatShortTime } from '../lib/format';

export function McpDrawer({
  open,
  onClose,
  logs,
  locks,
  tickOffset,
  infra,
  filterRequestId,
  onClearFilter,
  onResetDemo,
}) {
  const [tab, setTab] = useState('mcp');
  const [expandedId, setExpandedId] = useState(null);

  const visibleLogs = filterRequestId
    ? logs.filter((l) => l.requestId === filterRequestId)
    : logs;

  return (
    <>
      {/* Floating quick toggle when drawer is closed */}
      {!open ? (
        <button
          type="button"
          onClick={onClose}
          className="fixed bottom-5 right-5 z-30 hidden sm:flex items-center gap-2.5 rounded-full bg-swiggy-charcoal px-4 py-2.5 text-xs font-bold text-white shadow-card border border-white/10 transition hover:-translate-y-0.5 hover:bg-swiggy-charcoalSoft"
          aria-label="Open MCP and Redis activity panel"
        >
          <span className="flex h-2 w-2 rounded-full bg-swiggy-success animate-pulse" />
          <Activity className="h-4 w-4 text-swiggy-orange" aria-hidden="true" />
          <span>MCP &amp; Redis Trace</span>
          <span className="rounded-full bg-swiggy-orange px-2 py-0.5 text-[10px]">
            {logs.length}
          </span>
        </button>
      ) : null}

      {/* Backdrop */}
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-swiggy-charcoal/35 backdrop-blur-[2px]"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      {/* Slide-over panel */}
      <aside
        aria-label="MCP and Redis Activity Drawer"
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-[440px] flex-col bg-[#161925] text-white shadow-2xl transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-swiggy-orange" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold tracking-tight">
                MCP &amp; Redis Activity
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-white/60">
              Live Swiggy MCP tool traces, TTL locks &amp; idempotency keys
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-white/60 hover:bg-white/10 hover:text-white transition"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Infra Status Pills */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-5 py-2.5 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-white/85">
              <Database className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              DB: {infra?.dbMode === 'mongodb' ? 'MongoDB' : 'Memory Fallback'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-white/85">
              <Lock className="h-3 w-3 text-swiggy-orange" aria-hidden="true" />
              Redis: {infra?.redisMode === 'redis' ? 'Live' : 'Adapter'}
            </span>
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-white/70 hover:bg-white/10 hover:text-white transition"
            title="Reset demo data"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1 border-b border-white/10 p-3">
          <button
            type="button"
            onClick={() => setTab('mcp')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'mcp'
                ? 'bg-swiggy-orange text-white shadow-sm'
                : 'text-white/65 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>MCP Tool Trace ({visibleLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('redis')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'redis'
                ? 'bg-swiggy-orange text-white shadow-sm'
                : 'text-white/65 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Redis Locks ({locks.length})</span>
          </button>
        </div>

        {/* Optional request filter pill */}
        {tab === 'mcp' && filterRequestId ? (
          <div className="flex items-center justify-between bg-swiggy-orange/15 px-5 py-2 text-[11px] text-orange-200 border-b border-swiggy-orange/25">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Filter className="h-3 w-3" />
              Filtered: <strong>{filterRequestId}</strong>
            </span>
            <button
              type="button"
              onClick={onClearFilter}
              className="font-semibold underline hover:text-white"
            >
              Show all
            </button>
          </div>
        ) : null}

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 thin-scroll">
          {tab === 'mcp' ? (
            visibleLogs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-white/50">
                No MCP tool calls recorded yet. Post a split request to inspect live Swiggy MCP traces.
              </div>
            ) : (
              visibleLogs.map((log) => {
                const isOpen = expandedId === log.id;
                const badgeTone =
                  log.status === 'ERROR'
                    ? 'bg-red-500/20 text-red-300 border-red-400/30'
                    : log.status === 'WARN'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30';

                return (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] overflow-hidden transition hover:border-white/20"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : log.id)}
                      className="flex w-full items-start justify-between gap-2 px-3.5 py-3 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badgeTone}`}>
                            {log.status}
                          </span>
                          <span className="truncate font-mono text-[11px] font-semibold text-orange-300">
                            {log.tool}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-white/55">
                          <span>{log.latencyMs} ms</span>
                          <span>•</span>
                          <span>{formatShortTime(log.timestamp)}</span>
                          {log.requestId ? (
                            <>
                              <span>•</span>
                              <span className="font-mono text-white/70">{log.requestId}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-white/50 mt-0.5" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-white/50 mt-0.5" />
                      )}
                    </button>

                    {isOpen ? (
                      <div className="border-t border-white/10 bg-[#0F121B] px-3.5 py-3 space-y-2 text-[11px]">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45 mb-1">
                            Input Payload
                          </p>
                          <pre className="overflow-x-auto rounded-lg bg-black/40 p-2 font-mono text-[10px] text-sky-200 leading-relaxed thin-scroll">
                            {JSON.stringify(log.input, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45 mb-1">
                            Response Output
                          </p>
                          <pre className="overflow-x-auto rounded-lg bg-black/40 p-2 font-mono text-[10px] text-emerald-200 leading-relaxed thin-scroll">
                            {JSON.stringify(log.output, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )
          ) : locks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-white/50">
              No active Redis locks or idempotency keys right now. Start a split request to watch the 10-minute TTL lock live.
            </div>
          ) : (
            locks.map((item) => {
              const remaining = Math.max(0, (item.ttl || 0) - tickOffset);
              const catColor =
                item.category === 'SPLIT_LOCK'
                  ? 'bg-orange-500/20 text-orange-300'
                  : item.category === 'JOINER_LOCK'
                  ? 'bg-purple-500/20 text-purple-300'
                  : item.category === 'IDEMPOTENCY'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : item.category === 'GRACE_TIMER'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-sky-500/20 text-sky-300';

              return (
                <div
                  key={item.key}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${catColor}`}>
                      {item.category === 'IDEMPOTENCY' ? (
                        <KeyRound className="h-3 w-3" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      {item.category.replace('_', ' ')}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-white">
                      <Clock className="h-3 w-3 text-swiggy-orange" />
                      {formatCountdown(remaining)}
                    </span>
                  </div>
                  <p className="mt-2 break-all font-mono text-[11px] text-white/85">
                    {item.key}
                  </p>
                  {item.value ? (
                    <p className="mt-1 text-[10px] text-white/50 truncate">
                      {typeof item.value === 'string'
                        ? item.value
                        : `status: ${item.value.status || (item.value.verified ? 'verified' : 'active')}`}
                    </p>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
