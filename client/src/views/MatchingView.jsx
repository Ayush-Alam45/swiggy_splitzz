import React, { useState } from 'react';
import {
  PhoneCall,
  Check,
  X,
  Clock,
  MapPin,
  Star,
  Sparkles,
  Lock,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { StatusBadge, VerifiedBadge } from '../components/StatusBadge';
import { MaskedCallModal } from '../components/MaskedCallModal';
import { formatCountdown, formatINR } from '../lib/format';

export function MatchingView({
  request,
  matches,
  tickOffset,
  persona,
  loading,
  onAcceptMatch,
  onRejectMatch,
  onMaskedCallComplete,
  onBackToPost,
}) {
  const [callMatch, setCallMatch] = useState(null);

  if (!request) {
    return (
      <div className="rounded-3xl border border-dashed border-swiggy-border bg-white p-12 text-center shadow-soft">
        <Sparkles className="mx-auto h-10 w-10 text-swiggy-orange/60" />
        <h3 className="mt-3 font-display text-lg font-bold">No Active Split Request</h3>
        <p className="mt-1 text-sm text-swiggy-muted">
          Post a dish split first to run AI smart matching with verified campus peers.
        </p>
        <button
          type="button"
          onClick={onBackToPost}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-swiggy-orange px-4 py-2.5 text-xs font-bold text-white shadow-glow"
        >
          <ArrowLeft className="h-4 w-4" />
          Go to Post Split
        </button>
      </div>
    );
  }

  const remainingTtl = Math.max(0, (request.lockTtlSeconds || 0) - tickOffset);
  const activeMatches = matches.filter((m) => m.status !== 'REJECTED');
  const rejectedCount = matches.filter((m) => m.status === 'REJECTED').length;

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Header Summary Card */}
      <div className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-soft flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge state={request.state} pulse />
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-swiggy-charcoal">
              {request.id}
            </span>
          </div>
          <h2 className="mt-2 font-display text-xl font-extrabold text-swiggy-charcoal">
            AI Smart Matches for {request.dishName}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-swiggy-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-swiggy-orange" />
              {request.pickupPoint}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-swiggy-orange" />
              {request.timeWindow}
            </span>
            <span>
              Booker: <strong>{formatINR(request.bookerShare)}</strong> / Remaining:{' '}
              <strong className="text-swiggy-success">{formatINR(request.joinerShare)}</strong>
            </span>
          </p>
        </div>

        {/* Redis Lock Countdown */}
        <div className="flex items-center gap-3 rounded-2xl bg-swiggy-charcoal px-4 py-3 text-white shrink-0">
          <Lock className="h-4 w-4 text-swiggy-orange" />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
              Redis Lock TTL
            </p>
            <p className="font-mono text-lg font-bold leading-none mt-0.5 text-orange-300">
              {formatCountdown(remainingTtl)}
            </p>
          </div>
        </div>
      </div>

      {/* Role Context Tip for Demo Recording */}
      {persona === 'joiner' ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-swiggy-success" />
          <p>
            <strong>Student B View (Priya):</strong> You appear as the #1 verified match for Aarav’s{' '}
            {request.dishName} split at {request.pickupPoint}. Switch back to <strong>Student A</strong> to accept or test the masked call!
          </p>
        </div>
      ) : null}

      {/* Transparency Weight Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'Dish Match', weight: '40%', color: 'bg-swiggy-orange' },
          { label: 'Budget Fit', weight: '30%', color: 'bg-swiggy-success' },
          { label: 'Pickup Proximity', weight: '20%', color: 'bg-blue-500' },
          { label: 'Timing Match', weight: '10%', color: 'bg-purple-500' },
        ].map((w) => (
          <div
            key={w.label}
            className="flex items-center justify-between rounded-xl border border-swiggy-border bg-white px-3.5 py-2 text-xs shadow-sm"
          >
            <span className="flex items-center gap-2 font-medium text-swiggy-charcoalSoft">
              <span className={`h-2 w-2 rounded-full ${w.color}`} />
              {w.label}
            </span>
            <span className="font-display font-bold text-swiggy-charcoal">{w.weight}</span>
          </div>
        ))}
      </div>

      {/* Candidate Cards */}
      {activeMatches.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-swiggy-border bg-white p-10 text-center">
          <p className="font-display text-base font-bold text-swiggy-charcoal">
            All current candidates rejected ({rejectedCount})
          </p>
          <p className="mt-1 text-xs text-swiggy-muted">
            Post a fresh split request to search new verified campus students.
          </p>
          <button
            type="button"
            onClick={onBackToPost}
            className="mt-4 rounded-xl bg-swiggy-orange px-4 py-2 text-xs font-bold text-white"
          >
            Post New Split
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {activeMatches.map((match, idx) => {
            const isTop = idx === 0;
            const callLogged = (request.maskedCallLog || []).some((c) => c.matchId === match.id);
            const parts = match.breakdown || {};
            const isAccepted = match.status === 'ACCEPTED';

            return (
              <article
                key={match.id}
                className={`relative flex flex-col rounded-3xl border bg-white p-5 transition-all ${
                  isTop
                    ? 'border-swiggy-orange shadow-glow ring-1 ring-swiggy-orange/20'
                    : 'border-swiggy-border shadow-soft'
                }`}
              >
                {isTop ? (
                  <span className="absolute -top-2.5 left-5 inline-flex items-center gap-1 rounded-full bg-swiggy-orange px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                    <Sparkles className="h-3 w-3" />
                    Best AI Match
                  </span>
                ) : null}

                {/* Candidate Header */}
                <div className="flex items-start justify-between gap-3 pt-1">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white shadow-sm"
                      style={{ backgroundColor: match.avatarColor || '#1BA672' }}
                    >
                      {match.avatarInitials}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-swiggy-charcoal">
                          {match.joinerName}
                        </h3>
                        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-swiggy-charcoal">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {match.joinerRating}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <VerifiedBadge code={match.collegeIdCode} />
                      </div>
                      <p className="mt-1.5 text-xs text-swiggy-muted leading-snug">
                        {match.joinerHostelGate} • {match.joinerCompletedSplits} completed splits
                      </p>
                    </div>
                  </div>

                  {/* Compatibility Ring / Score */}
                  <div className="shrink-0 text-right">
                    <div
                      className={`inline-flex h-14 w-14 flex-col items-center justify-center rounded-2xl border-2 ${
                        match.score >= 90
                          ? 'border-swiggy-success bg-emerald-50 text-swiggy-success'
                          : 'border-swiggy-orange bg-swiggy-orangeLight text-swiggy-orangeDark'
                      }`}
                    >
                      <span className="font-display text-lg font-extrabold leading-none">
                        {match.score}%
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-wide mt-0.5">
                        Match
                      </span>
                    </div>
                  </div>
                </div>

                {/* Summary Reason */}
                <p className="mt-3 rounded-xl bg-swiggy-cream px-3 py-2 text-xs font-medium text-swiggy-charcoalSoft">
                  {match.note}
                </p>

                {/* Transparent Score Breakdown Bars */}
                <div className="mt-4 space-y-2">
                  {[
                    { key: 'dish', bar: 'bg-swiggy-orange' },
                    { key: 'budget', bar: 'bg-swiggy-success' },
                    { key: 'pickup', bar: 'bg-blue-500' },
                    { key: 'timing', bar: 'bg-purple-500' },
                  ].map(({ key, bar }) => {
                    const b = parts[key];
                    if (!b) return null;
                    const pct = Math.round((b.score / b.max) * 100);
                    return (
                      <div key={key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-swiggy-muted">{b.label}</span>
                          <span className="font-mono font-bold text-swiggy-charcoal">
                            {b.score}/{b.max}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${bar} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Masked Call Indicator */}
                {callLogged ? (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-swiggy-success">
                    <Check className="h-3.5 w-3.5" />
                    Masked call completed ({match.maskedPhone}) • Details confirmed
                  </p>
                ) : null}

                {/* Action Row */}
                <div className="mt-auto pt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={loading || isAccepted}
                    onClick={() => onAcceptMatch(match.id)}
                    className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-swiggy-orange px-4 py-2.5 text-xs font-bold text-white shadow-soft transition hover:bg-swiggy-orangeDark disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {isAccepted ? 'Accepted' : 'Accept Match'}
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setCallMatch(match)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-swiggy-charcoal bg-swiggy-charcoal px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-swiggy-charcoalSoft"
                  >
                    <PhoneCall className="h-3.5 w-3.5 text-emerald-400" />
                    Masked Call
                  </button>

                  {!isAccepted ? (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => onRejectMatch(match.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-swiggy-border bg-white px-3 py-2.5 text-xs font-semibold text-swiggy-muted transition hover:border-red-200 hover:bg-red-50 hover:text-swiggy-error"
                      title="Reject match"
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MaskedCallModal
        open={Boolean(callMatch)}
        match={callMatch}
        pickupPoint={request.pickupPoint}
        timeWindow={request.timeWindow}
        onClose={() => setCallMatch(null)}
        onComplete={(durationSeconds) => {
          const id = callMatch.id;
          setCallMatch(null);
          onMaskedCallComplete(id, durationSeconds);
        }}
      />
    </div>
  );
}
