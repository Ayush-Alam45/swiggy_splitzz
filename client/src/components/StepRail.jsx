import React from 'react';
import { Utensils, Sparkles, Wallet, PackageCheck, Check } from 'lucide-react';

const STEPS = [
  { key: 'post', title: '1. Post Split', desc: 'Dish & Share', icon: Utensils },
  { key: 'match', title: '2. AI Match', desc: 'Verified Peers', icon: Sparkles },
  { key: 'pay', title: '3. Dual Pay', desc: 'UPI Pre-Lock', icon: Wallet },
  { key: 'order', title: '4. Live & OTP', desc: '1 Rider • 1 Drop', icon: PackageCheck },
];

export function StepRail({ activeScreen, onSelectScreen, requestState, hasOrder }) {
  const maxUnlockedIndex = (() => {
    if (hasOrder || ['ORDER_PLACED', 'OUT_FOR_DELIVERY', 'COMPLETED'].includes(requestState)) return 3;
    if (['PAYMENT_PENDING', 'BOTH_PAID_LOCKED', 'PAYMENT_FAILED_REFUNDED'].includes(requestState)) return 2;
    if (requestState === 'MATCH_SUGGESTED' || requestState === 'BOOKER_ACCEPTED') return 1;
    return 0;
  })();

  const activeIdx = STEPS.findIndex((s) => s.key === activeScreen);

  return (
    <div className="mb-6 rounded-2xl border border-swiggy-border bg-white p-2 shadow-soft">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isCurrent = step.key === activeScreen;
          const isDone = idx < maxUnlockedIndex || (requestState === 'COMPLETED' && idx <= 3);
          const unlocked = idx <= maxUnlockedIndex;

          return (
            <button
              key={step.key}
              type="button"
              disabled={!unlocked}
              onClick={() => unlocked && onSelectScreen(step.key)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all ${
                isCurrent
                  ? 'bg-swiggy-orange text-white shadow-glow'
                  : isDone
                  ? 'bg-emerald-50/70 text-swiggy-charcoal hover:bg-emerald-50'
                  : unlocked
                  ? 'bg-swiggy-cream/60 text-swiggy-charcoal hover:bg-swiggy-orangeLight/70'
                  : 'cursor-not-allowed opacity-45 bg-slate-50 text-slate-400'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  isCurrent
                    ? 'bg-white/20 text-white'
                    : isDone
                    ? 'bg-swiggy-success text-white'
                    : 'bg-white text-swiggy-charcoal shadow-sm'
                }`}
              >
                {isDone && !isCurrent && idx < activeIdx ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Icon className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-xs font-bold">{step.title}</p>
                <p
                  className={`truncate text-[10px] font-medium ${
                    isCurrent ? 'text-white/85' : 'text-swiggy-muted'
                  }`}
                >
                  {step.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
