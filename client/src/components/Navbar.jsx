// client/src/components/Navbar.jsx
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  LogOut,
  GraduationCap,
  ChefHat,
  Bike,
  MapPin,
  MoreHorizontal,
  Activity,
  BarChart3,
  WifiOff,
  Flame,
} from 'lucide-react';
import { clearRole, getRole, getName, ROLES } from '../lib/role';

const ROLE_ICONS = {
  student: GraduationCap,
  restaurant: ChefHat,
  rider: Bike,
};

export function Navbar({
  mcpCount = 0,
  lockCount = 0,
  onToggleMcp,
  sseConnected,
  campus,
  onOpenOps,
}) {
  const navigate = useNavigate();
  const roleKey = getRole();
  const typedName = getName();
  const roleMeta = roleKey ? ROLES[roleKey] : null;
  const RoleIcon = roleKey ? ROLE_ICONS[roleKey] : GraduationCap;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    clearRole();
    navigate('/', { replace: true });
  };

  const handleOpenMcp = () => {
    setMenuOpen(false);
    onToggleMcp?.();
  };

  const handleOpenOps = () => {
    setMenuOpen(false);
    onOpenOps?.();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-swiggy-border/70 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
        <button
          type="button"
          onClick={() => navigate(roleKey ? `/${roleKey}` : '/')}
          className="flex items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-swiggy-orange/40"
          aria-label="Swiggy Splitz home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-swiggy-orange text-white shadow-sm">
            <Flame className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-[17px] font-extrabold tracking-tight text-swiggy-charcoal leading-none">
            Swiggy <span className="text-swiggy-orange">Splitz</span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <div
            className="hidden sm:flex items-center gap-1.5 rounded-xl border border-swiggy-border bg-swiggy-cream/50 px-3 py-1.5 text-xs font-semibold text-swiggy-charcoal"
            title={campus || 'IIT Campus North'}
          >
            <MapPin className="h-3.5 w-3.5 text-swiggy-orange" aria-hidden="true" />
            <span className="max-w-[140px] truncate">{campus || 'IIT Campus North'}</span>
            {sseConnected ? (
              <span
                className="ml-1 inline-flex h-1.5 w-1.5 rounded-full bg-swiggy-success animate-pulse-soft"
                title="Live connection"
                aria-hidden="true"
              />
            ) : (
              <WifiOff
                className="ml-1 h-3 w-3 text-swiggy-warning"
                title="Reconnecting"
                aria-hidden="true"
              />
            )}
          </div>

          {roleMeta ? (
            <div className="flex items-center gap-2 rounded-xl border border-swiggy-border bg-white px-2.5 py-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-swiggy-charcoal text-white">
                <RoleIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="hidden sm:block leading-tight">
                <span className="block text-[11px] font-bold text-swiggy-charcoal">
                  {typedName || roleMeta.label}
                </span>
                <span className="block text-[10px] font-medium text-swiggy-muted">
                  {roleMeta.label}
                </span>
              </span>
            </div>
          ) : null}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-swiggy-border bg-white px-2.5 text-swiggy-charcoal transition hover:border-swiggy-orange/50 hover:bg-swiggy-cream/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-swiggy-orange/40"
              title="More options"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              <ChevronDown
                className={`h-3 w-3 text-swiggy-muted transition-transform ${
                  menuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 origin-top-right rounded-2xl border border-swiggy-border bg-white p-1.5 shadow-card"
              >
                <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-swiggy-muted">
                  Demo Tools
                </p>

                {onOpenOps ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenOps}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-swiggy-charcoal hover:bg-swiggy-cream"
                  >
                    <BarChart3 className="h-4 w-4 text-swiggy-charcoal" aria-hidden="true" />
                    <span className="flex-1">Swiggy Ops Dashboard</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleOpenMcp}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-swiggy-charcoal hover:bg-swiggy-cream"
                >
                  <Activity className="h-4 w-4 text-swiggy-orange" aria-hidden="true" />
                  <span className="flex-1">MCP &amp; Redis Activity</span>
                  <span className="inline-flex items-center gap-1">
                    {mcpCount > 0 ? (
                      <span className="rounded-full bg-swiggy-orange px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {mcpCount}
                      </span>
                    ) : null}
                    {lockCount > 0 ? (
                      <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-swiggy-success">
                        {lockCount} lock{lockCount > 1 ? 's' : ''}
                      </span>
                    ) : null}
                  </span>
                </button>

                <div className="my-1 h-px bg-swiggy-border/70" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-swiggy-error hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="flex-1">Logout</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}