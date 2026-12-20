import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Clock,
  Sparkles,
  Star,
  ArrowRight,
  Tag,
  Wallet,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { DishArt } from '../components/DishArt';
import { VegIndicator } from '../components/StatusBadge';
import { formatINR } from '../lib/format';

export function BookerPostView({
  dishes,
  pickupPoints,
  timeWindows,
  preferenceTags,
  onCreateSplit,
  loading,
}) {
  const [selectedDishId, setSelectedDishId] = useState(dishes[0]?.id || 'dish_biryani');
  const [bookerShare, setBookerShare] = useState(60); // 50/50 Biryani default -> ₹76 / ₹76 exact demo!
  const [pickupPoint, setPickupPoint] = useState(pickupPoints[0]?.id || 'Hostel Gate 1');
  const [timeWindow, setTimeWindow] = useState(timeWindows[0] || 'Now');
  const [preferences, setPreferences] = useState(['Same dish']);
  const [vegFilter, setVegFilter] = useState(false);

  const visibleDishes = useMemo(
    () => (vegFilter ? dishes.filter((d) => d.veg) : dishes),
    [dishes, vegFilter]
  );

  const selectedDish = useMemo(
    () => dishes.find((d) => d.id === selectedDishId) || dishes[0],
    [dishes, selectedDishId]
  );

  const handleSelectDish = (dish) => {
    setSelectedDishId(dish.id);
    // Default nicely to recommended even split
    const even = Math.round(dish.price / 2);
    setBookerShare(even);
  };

  const togglePreference = (tag) => {
    setPreferences((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const minShare = selectedDish ? Math.max(30, Math.round(selectedDish.price * 0.3)) : 40;
  const maxShare = selectedDish ? Math.min(selectedDish.price - 30, Math.round(selectedDish.price * 0.7)) : 80;
  const safeShare = selectedDish ? Math.max(minShare, Math.min(maxShare, bookerShare)) : 50;
  const remaining = selectedDish ? selectedDish.price - safeShare : 70;
  const ratio = selectedDish ? safeShare / selectedDish.price : 0.5;
  const estGst = selectedDish ? Math.round(selectedDish.price * 0.1) : 12;
  const estDelivery = 20;
  const estBookerTotal = safeShare + Math.round(estGst * ratio) + Math.round(estDelivery * ratio);
  const estJoinerTotal = selectedDish.price + estGst + estDelivery - estBookerTotal;
  const sliderPct = ((safeShare - minShare) / Math.max(1, maxShare - minShare)) * 100;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedDish) return;
    onCreateSplit({
      dishId: selectedDish.id,
      bookerShare: safeShare,
      pickupPoint,
      timeWindow,
      preferences,
    });
  };

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Compact Hero Value Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-swiggy-charcoal px-6 py-6 text-white shadow-card sm:px-8">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-swiggy-orange/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-orange-300 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Turn ₹0 abandoned orders into verified campus splits
            </div>
            <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Craving {selectedDish?.name || 'Biryani'} on a{' '}
              <span className="text-swiggy-orange">₹50 budget?</span>
            </h2>
            <p className="mt-1.5 text-sm text-white/75 leading-relaxed">
              Pick a dish, set your share, and let Swiggy Splitz AI match you with a verified student at your hostel gate. One order, one rider, ₹0 extra delivery cost.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 text-center backdrop-blur-sm">
              <p className="font-display text-lg font-extrabold text-swiggy-orange">₹0</p>
              <p className="text-[10px] font-medium text-white/70">Extra Fee</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 text-center backdrop-blur-sm">
              <p className="font-display text-lg font-extrabold text-emerald-400">10m</p>
              <p className="text-[10px] font-medium text-white/70">Redis Lock</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 text-center backdrop-blur-sm">
              <p className="font-display text-lg font-extrabold text-white">100%</p>
              <p className="text-[10px] font-medium text-white/70">ID Verified</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Curated Campus Menu */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-swiggy-charcoal">
                Curated Campus Menu
              </h3>
              <p className="text-xs text-swiggy-muted">
                Split-friendly portions from top-rated hostel-road kitchens
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVegFilter((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  vegFilter
                    ? 'border-swiggy-success bg-emerald-50 text-swiggy-success'
                    : 'border-swiggy-border bg-white text-swiggy-charcoal hover:border-swiggy-success/60'
                }`}
              >
                <VegIndicator veg />
                <span>Veg only</span>
              </button>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            {visibleDishes.map((dish) => {
              const active = dish.id === selectedDish?.id;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => handleSelectDish(dish)}
                  className={`group flex flex-col rounded-2xl border bg-white p-3 text-left transition-all duration-150 ${
                    active
                      ? 'border-swiggy-orange ring-2 ring-swiggy-orange/25 shadow-glow'
                      : 'border-swiggy-border hover:border-swiggy-orange/50 hover:shadow-soft'
                  }`}
                >
                  <DishArt artKey={dish.artKey} size="md" />
                  <div className="mt-3 flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <VegIndicator veg={dish.veg} />
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-swiggy-success">
                          <Star className="h-3 w-3 fill-swiggy-success" aria-hidden="true" />
                          {dish.rating}
                        </span>
                      </div>
                      <span className="rounded-full bg-swiggy-orangeLight px-2 py-0.5 text-[10px] font-bold text-swiggy-orangeDark">
                        Split ~₹{Math.round(dish.price / 2)}
                      </span>
                    </div>

                    <h4 className="mt-1.5 font-display text-sm font-bold text-swiggy-charcoal leading-snug">
                      {dish.name}
                    </h4>
                    <p className="mt-0.5 text-[11px] text-swiggy-muted truncate">
                      {dish.restaurant}
                    </p>
                    <p className="mt-1.5 text-[11px] text-swiggy-charcoalSoft/80 line-clamp-2">
                      {dish.portionNote}
                    </p>

                    <div className="mt-auto pt-3 flex items-center justify-between border-t border-swiggy-border/60">
                      <div>
                        <span className="text-[10px] text-swiggy-muted block leading-none">
                          Full price
                        </span>
                        <span className="font-display text-base font-extrabold text-swiggy-charcoal">
                          {formatINR(dish.price)}
                        </span>
                      </div>
                      <span
                        className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                          active
                            ? 'bg-swiggy-orange text-white'
                            : 'bg-swiggy-cream text-swiggy-charcoal group-hover:bg-swiggy-orangeLight'
                        }`}
                      >
                        {active ? 'Selected' : 'Select'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Interactive Split Configurator */}
        <section className="lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="sticky top-24 rounded-3xl border border-swiggy-border bg-white p-5 shadow-card space-y-5"
          >
            <div className="flex items-center gap-3 pb-4 border-b border-swiggy-border/80">
              <DishArt artKey={selectedDish?.artKey} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-swiggy-orange">
                  Active Selection
                </p>
                <h3 className="truncate font-display text-base font-bold text-swiggy-charcoal">
                  {selectedDish?.name}
                </h3>
                <p className="text-xs text-swiggy-muted">
                  Full Dish: <strong>{formatINR(selectedDish?.price)}</strong> • {selectedDish?.prepTimeMins} mins
                </p>
              </div>
            </div>

            {/* Interactive Share Slider */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor="share-slider" className="text-xs font-bold text-swiggy-charcoal flex items-center gap-1.5">
                  <Wallet className="h-3.5 w-3.5 text-swiggy-orange" />
                  Set Your Dish Share
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBookerShare(selectedDish.recommendedMinShare || 50)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      safeShare === (selectedDish.recommendedMinShare || 50)
                        ? 'bg-swiggy-charcoal text-white'
                        : 'bg-swiggy-cream text-swiggy-muted hover:text-swiggy-charcoal'
                    }`}
                  >
                    Budget {formatINR(selectedDish.recommendedMinShare || 50)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookerShare(Math.round(selectedDish.price / 2))}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      safeShare === Math.round(selectedDish.price / 2)
                        ? 'bg-swiggy-charcoal text-white'
                        : 'bg-swiggy-cream text-swiggy-muted hover:text-swiggy-charcoal'
                    }`}
                  >
                    50/50 Even
                  </button>
                </div>
              </div>

              <input
                id="share-slider"
                type="range"
                min={minShare}
                max={maxShare}
                step={5}
                value={safeShare}
                onChange={(e) => setBookerShare(Number(e.target.value))}
                className="splitz-slider w-full"
                style={{
                  background: `linear-gradient(to right, #FC8019 0%, #FC8019 ${sliderPct}%, #EFE5DC ${sliderPct}%, #EFE5DC 100%)`,
                }}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-swiggy-orangeLight/75 border border-swiggy-orange/25 p-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-swiggy-orangeDark">
                    Your Share ({Math.round(ratio * 100)}%)
                  </span>
                  <p className="mt-0.5 font-display text-xl font-extrabold text-swiggy-charcoal">
                    {formatINR(safeShare)}
                  </p>
                  <span className="text-[10px] text-swiggy-muted">
                    Est. w/ fees: <strong>{formatINR(estBookerTotal)}</strong>
                  </span>
                </div>
                <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/70 p-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-swiggy-success">
                    Remaining ({100 - Math.round(ratio * 100)}%)
                  </span>
                  <p className="mt-0.5 font-display text-xl font-extrabold text-swiggy-charcoal">
                    {formatINR(remaining)}
                  </p>
                  <span className="text-[10px] text-swiggy-muted">
                    Est. w/ fees: <strong>{formatINR(estJoinerTotal)}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Pickup Point Selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-swiggy-charcoal flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-swiggy-orange" />
                Shared Campus Pickup Point
              </p>
              <div className="grid grid-cols-3 gap-2">
                {pickupPoints.map((pt) => {
                  const active = pt.id === pickupPoint;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => setPickupPoint(pt.id)}
                      className={`rounded-xl border px-2 py-2.5 text-center transition ${
                        active
                          ? 'border-swiggy-charcoal bg-swiggy-charcoal text-white shadow-sm'
                          : 'border-swiggy-border bg-swiggy-cream/50 text-swiggy-charcoal hover:border-swiggy-orange/50'
                      }`}
                    >
                      <span className="block text-[11px] font-bold leading-tight">{pt.label}</span>
                      <span
                        className={`block mt-0.5 text-[9px] ${
                          active ? 'text-white/70' : 'text-swiggy-muted'
                        }`}
                      >
                        {pt.zone}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Window Selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-swiggy-charcoal flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-swiggy-orange" />
                Delivery Time Window
              </p>
              <div className="flex flex-wrap gap-2">
                {timeWindows.map((win) => {
                  const active = win === timeWindow;
                  return (
                    <button
                      key={win}
                      type="button"
                      onClick={() => setTimeWindow(win)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-swiggy-orange bg-swiggy-orange text-white shadow-sm'
                          : 'border-swiggy-border bg-white text-swiggy-charcoal hover:border-swiggy-orange/50'
                      }`}
                    >
                      {win}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preference Tags */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-swiggy-charcoal flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-swiggy-orange" />
                Matching Preferences
              </p>
              <div className="flex flex-wrap gap-2">
                {preferenceTags.map((tag) => {
                  const active = preferences.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => togglePreference(tag)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-swiggy-success bg-emerald-50 text-swiggy-success font-semibold'
                          : 'border-swiggy-border bg-swiggy-cream/40 text-swiggy-muted hover:text-swiggy-charcoal'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-swiggy-orange to-[#FF9233] px-5 py-3.5 font-display text-sm font-bold text-white shadow-glow transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Search className="h-4 w-4 animate-spin" />
                  Matching via AI + Redis...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Find Split Partner
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-swiggy-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-swiggy-success" />
              Locks request in Redis (10 min TTL) &amp; calls <code className="font-mono text-[10px]">mcp.food.searchDishes</code>
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
