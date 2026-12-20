import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export function ToastStack({ toasts, onDismiss }) {
  return (
    <div
      className="fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 flex-col gap-2 w-[92vw] max-w-md pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const id = setTimeout(() => onDismiss(toast.id), toast.duration || 3600);
    return () => clearTimeout(id);
  }, [toast, onDismiss]);

  const tone =
    toast.type === 'error'
      ? 'bg-swiggy-charcoal text-white border-swiggy-error/60'
      : toast.type === 'success'
      ? 'bg-swiggy-charcoal text-white border-swiggy-success/60'
      : 'bg-swiggy-charcoal text-white border-swiggy-orange/60';

  const Icon =
    toast.type === 'error' ? AlertTriangle : toast.type === 'success' ? CheckCircle2 : Info;
  const iconColor =
    toast.type === 'error'
      ? 'text-swiggy-error'
      : toast.type === 'success'
      ? 'text-swiggy-success'
      : 'text-swiggy-orange';

  return (
    <div
      className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-card animate-slide-up ${tone}`}
      role="status"
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div className="flex-1 text-sm leading-snug">
        {toast.title ? <p className="font-semibold">{toast.title}</p> : null}
        <p className="text-white/85 text-xs mt-0.5">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white transition"
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
