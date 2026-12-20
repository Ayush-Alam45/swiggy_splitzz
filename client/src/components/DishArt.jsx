import React from 'react';

const ART_THEMES = {
  biryani: {
    bg: 'from-[#FFE4C4] via-[#FFC58A] to-[#FC8019]',
    bowl: '#7C3515',
    accent: '#FFF6E8',
    emoji: '🍲',
    badge: '550g Handi',
  },
  paneer: {
    bg: 'from-[#FFE8CC] via-[#FDBA74] to-[#EA580C]',
    bowl: '#9A3412',
    accent: '#FEF3C7',
    emoji: '🥘',
    badge: 'Combo Box',
  },
  noodles: {
    bg: 'from-[#FEF3C7] via-[#FCD34D] to-[#F59E0B]',
    bowl: '#282C3F',
    accent: '#FFFBEB',
    emoji: '🍜',
    badge: 'Wok Fresh',
  },
  burger: {
    bg: 'from-[#FEE2E2] via-[#FDBA74] to-[#FC8019]',
    bowl: '#7C2D12',
    accent: '#FFF7ED',
    emoji: '🍔',
    badge: 'Fries + Burger',
  },
  momos: {
    bg: 'from-[#DCFCE7] via-[#86EFAC] to-[#1BA672]',
    bowl: '#14532D',
    accent: '#F0FDF4',
    emoji: '🥟',
    badge: '8 pcs (4+4)',
  },
  dosa: {
    bg: 'from-[#FEF9C3] via-[#FDE68A] to-[#D97706]',
    bowl: '#78350F',
    accent: '#FFFBEB',
    emoji: '🥞',
    badge: 'Duo Box',
  },
};

export function DishArt({ artKey = 'biryani', size = 'md', className = '' }) {
  const theme = ART_THEMES[artKey] || ART_THEMES.biryani;
  const dims =
    size === 'sm' ? 'h-14 w-14 rounded-xl text-2xl' : size === 'lg' ? 'h-32 w-full rounded-2xl text-5xl' : 'h-24 w-full rounded-xl text-4xl';

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${theme.bg} flex items-center justify-center select-none ${dims} ${className}`}
      aria-hidden="true"
    >
      {/* Decorative plate rings */}
      <div className="absolute h-28 w-28 rounded-full border border-white/40 bg-white/15 backdrop-blur-[1px]" />
      <div className="absolute h-20 w-20 rounded-full border border-white/50 bg-white/25" />
      <div className="relative z-10 drop-shadow-md transform transition-transform duration-300 group-hover:scale-110">
        {theme.emoji}
      </div>
      {size !== 'sm' ? (
        <span className="absolute bottom-2 left-2 rounded-full bg-swiggy-charcoal/80 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-sm">
          {theme.badge}
        </span>
      ) : null}
    </div>
  );
}
