// client/src/views/LoginView.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  ChefHat,
  Bike,
  Flame,
  ArrowRight,
} from 'lucide-react';
import { ROLES, setSession } from '../lib/role';
import { api } from '../lib/api';

const CARDS = [
  {
    key: 'student',
    icon: GraduationCap,
    title: 'Student',
    desc: 'Order together, split the bill, pick up at hostel gate',
    accent: 'from-swiggy-orange to-[#FF9B42]',
    badge: 'Aarav Sharma  •  Priya Nair',
  },
  {
    key: 'restaurant',
    icon: ChefHat,
    title: 'Restaurant',
    desc: 'Receive split orders and mark them ready for pickup',
    accent: 'from-amber-500 to-orange-400',
    badge: 'Kitchen partner dashboard',
  },
  {
    key: 'rider',
    icon: Bike,
    title: 'Rider',
    desc: 'Pick up orders and verify dual OTPs at the hostel gate',
    accent: 'from-blue-600 to-blue-500',
    badge: 'Ravi Kumar  •  On route',
  },
];

export default function LoginView() {
  const navigate = useNavigate();
  const [roleKey, setRoleKey] = useState(null); // null | 'student' | 'restaurant' | 'rider'
  const [name, setName] = useState('');
  const [restaurants, setRestaurants] = useState([]);

  // Load restaurant names from dishes (so suggestions match your seed data)
  useEffect(() => {
    let mounted = true;
    api
      .getBootstrap()
      .then((data) => {
        if (!mounted) return;
        const names = Array.from(
          new Set((data.dishes || []).map((d) => d.restaurant).filter(Boolean))
        );
        setRestaurants(names);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const meta = roleKey ? ROLES[roleKey] : null;
  const canSubmit = Boolean(roleKey && name.trim().length >= 2);

  const suggestions = useMemo(() => {
    if (roleKey === 'restaurant') return restaurants;
    if (roleKey === 'student') return ['Aarav', 'Priya'];
    if (roleKey === 'rider') return ['Ravi'];
    return [];
  }, [roleKey, restaurants]);

  const handleEnter = (e) => {
    e?.preventDefault?.();
    if (!canSubmit) return;
    setSession(roleKey, name);
    navigate(`/${roleKey}`, { replace: true });
  };

  const handlePickRole = (key) => {
    setRoleKey(key);
    setName('');
  };

  return (
    <div className="min-h-screen bg-swiggy-cream flex flex-col">
      <header className="px-4 pt-10 pb-4 text-center">
        <div className="inline-flex items-center gap-2.5 mb-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-swiggy-orange to-[#FF9B42] text-white shadow-glow">
            <Flame className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-swiggy-charcoal">
            Swiggy <span className="text-swiggy-orange">Splitz</span>
          </h1>
        </div>
        <p className="text-sm text-swiggy-muted max-w-md mx-auto">
          Pick your role and enter your name. Every window stays in sync live — actions flow
          between Student, Restaurant and Rider in real time.
        </p>
      </header>

      <main className="flex-1 px-4 pb-10">
        <div className="mx-auto max-w-3xl space-y-5">
          {/* Role cards */}
          <div className="grid gap-3 md:grid-cols-3">
            {CARDS.map((c) => {
              const Icon = c.icon;
              const active = roleKey === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => handlePickRole(c.key)}
                  className={`group text-left rounded-3xl border p-5 shadow-soft transition-all hover:-translate-y-0.5 ${
                    active
                      ? 'border-swiggy-orange bg-white ring-2 ring-swiggy-orange/30'
                      : 'border-swiggy-border bg-white hover:border-swiggy-orange/50'
                  }`}
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${c.accent} text-white shadow-sm`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 font-display text-lg font-extrabold text-swiggy-charcoal">
                    {c.title}
                  </h2>
                  <p className="mt-1 text-xs text-swiggy-muted leading-relaxed">{c.desc}</p>
                  <p className="mt-3 text-[11px] font-semibold text-swiggy-charcoal/70">
                    {c.badge}
                  </p>
                  {active ? (
                    <p className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-swiggy-orange">
                      Selected <ArrowRight className="h-3 w-3" />
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Name input — appears after picking a role */}
          {roleKey ? (
            <form
              onSubmit={handleEnter}
              className="rounded-3xl border border-swiggy-border bg-white p-5 shadow-card space-y-3 animate-slide-up"
            >
              <div>
                <label
                  htmlFor="login-name"
                  className="text-xs font-bold text-swiggy-charcoal"
                >
                  Enter your {meta.label.toLowerCase()} name
                </label>
                <p className="text-[11px] text-swiggy-muted mt-0.5">{meta.hint}</p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="login-name"
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={meta.placeholder}
                  className="flex-1 rounded-xl border border-swiggy-border bg-swiggy-cream/50 px-3.5 py-2.5 text-sm font-semibold text-swiggy-charcoal outline-none focus:border-swiggy-orange focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-swiggy-orange px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-swiggy-orangeDark disabled:opacity-50"
                >
                  Enter
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {suggestions.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold text-swiggy-muted self-center mr-1">
                    Suggestions:
                  </span>
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setName(s)}
                      className="rounded-full border border-swiggy-border bg-swiggy-cream/50 px-2.5 py-1 text-[11px] font-semibold text-swiggy-charcoal hover:border-swiggy-orange/60 hover:bg-white"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : null}
            </form>
          ) : null}

          <div className="rounded-2xl border border-swiggy-border bg-white/70 p-4 text-center">
            <p className="text-[11px] text-swiggy-muted leading-relaxed">
              <strong className="text-swiggy-charcoal">Demo tip:</strong> open{' '}
              <code className="rounded bg-swiggy-cream px-1.5 py-0.5 font-mono text-[10px] text-swiggy-charcoal">
                /student
              </code>
              ,{' '}
              <code className="rounded bg-swiggy-cream px-1.5 py-0.5 font-mono text-[10px] text-swiggy-charcoal">
                /restaurant
              </code>{' '}
              and{' '}
              <code className="rounded bg-swiggy-cream px-1.5 py-0.5 font-mono text-[10px] text-swiggy-charcoal">
                /rider
              </code>{' '}
              in separate tabs. Each tab keeps its own identity — login as{' '}
              <strong>Aarav</strong> in one Student tab and <strong>Priya</strong> in another to
              see each student's private OTP.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}