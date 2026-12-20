import React, { useEffect, useState, useRef } from 'react';
import { PhoneCall, PhoneOff, ShieldCheck, CheckCircle2, Lock } from 'lucide-react';
import { formatCountdown } from '../lib/format';

export function MaskedCallModal({ open, match, pickupPoint, timeWindow, onClose, onComplete }) {
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [status, setStatus] = useState('calling'); // calling | done
  const dialogRef = useRef(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      setSecondsLeft(15);
      setStatus('calling');
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || status !== 'calling') return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setStatus('done');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [open, status]);

  if (!match) return null;

  const handleConfirm = () => {
    onComplete(15 - secondsLeft || 15);
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[92vw] max-w-sm rounded-3xl border border-swiggy-border bg-swiggy-charcoal p-0 text-white shadow-2xl backdrop:bg-swiggy-charcoal/55 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 text-center">
        <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Swiggy Privacy Bridge • Zero Number Sharing
        </div>

        <div
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full text-2xl font-bold text-white shadow-glow ring-4 ring-white/10"
          style={{ backgroundColor: match.avatarColor || '#1BA672' }}
        >
          {match.avatarInitials || 'PN'}
        </div>

        <h3 className="mt-4 font-display text-lg font-bold">{match.joinerName}</h3>
        <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Verified Student ID • {match.collegeIdCode}</span>
        </div>

        <p className="mt-3 font-mono text-base font-bold tracking-wider text-orange-300">
          {match.maskedPhone || '+91 80XXXX4821'}
        </p>
        <p className="mt-0.5 text-[11px] text-white/60">
          Masked virtual bridge for {pickupPoint} ({timeWindow})
        </p>

        {/* Simulated Audio Waveform */}
        <div className="my-5 flex h-10 items-center justify-center gap-1.5">
          {status === 'calling' ? (
            <>
              {['wave-1', 'wave-2', 'wave-3', 'wave-4', 'wave-5', 'wave-2', 'wave-4'].map((cls, i) => (
                <span
                  key={i}
                  className={`h-8 w-1.5 rounded-full bg-swiggy-orange animate-wave ${cls}`}
                />
              ))}
            </>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>Pickup &amp; split details confirmed!</span>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white/5 px-4 py-2.5 text-xs text-white/80">
          {status === 'calling' ? (
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <PhoneCall className="h-3.5 w-3.5 text-swiggy-orange animate-pulse" />
                Confirmation call live
              </span>
              <span className="font-mono font-bold text-orange-300">
                {formatCountdown(secondsLeft)}
              </span>
            </div>
          ) : (
            <span>Ready to proceed with upfront UPI split lock.</span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-4 py-3 text-xs font-semibold text-white hover:bg-white/15 transition"
          >
            <PhoneOff className="h-4 w-4 text-red-400" />
            End Call
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-swiggy-success px-4 py-3 text-xs font-bold text-white shadow-soft hover:bg-emerald-600 transition"
          >
            <CheckCircle2 className="h-4 w-4" />
            Confirm Details
          </button>
        </div>
      </div>
    </dialog>
  );
}
