// client/src/components/RouteMap.jsx
import React, { useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';

// ─── Fix Leaflet's default marker icon (broken in bundlers) ───
// Leaflet's default icon URLs don't resolve through Vite/Webpack.
// We build custom DivIcons instead — no external image files needed.
function makePinIcon(color, glyph) {
  return L.divIcon({
    className: 'splitz-pin',
    html: `
      <div style="
        display:flex;align-items:center;justify-content:center;
        width:34px;height:34px;border-radius:50% 50% 50% 0;
        background:${color};transform:rotate(-45deg);
        box-shadow:0 4px 12px rgba(0,0,0,0.25);
        border:2px solid #fff;
      ">
        <span style="transform:rotate(45deg);font-size:15px;line-height:1;">${glyph}</span>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
  });
}

function makeRiderIcon() {
  return L.divIcon({
    className: 'splitz-rider',
    html: `
      <div style="
        display:flex;align-items:center;justify-content:center;
        width:30px;height:30px;border-radius:50%;
        background:#FC8019;border:3px solid #fff;
        box-shadow:0 0 0 6px rgba(252,128,25,0.25), 0 4px 10px rgba(0,0,0,0.25);
        font-size:14px;
      ">🛵</div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

// ─── Fake campus coordinates (IIT Delhi-ish area, swap for your campus) ───
// Restaurant and each pickup gate have fixed lat/lng.
const RESTAURANT_COORDS = {
  'Biryani House': [28.5450, 77.1926],
  'Dosa Plaza': [28.5475, 77.1955],
  'Momo Corner': [28.5430, 77.1900],
};

const PICKUP_COORDS = {
  'Hostel Gate 1': [28.5495, 77.1990],
  'Hostel Gate 2': [28.5510, 77.1965],
  'Main Gate': [28.5445, 77.1940],
};

const DEFAULT_RESTAURANT = [28.5450, 77.1926];
const DEFAULT_PICKUP = [28.5495, 77.1990];

// ─── Progress along route by stage ───
// 0 = at restaurant, 1 = at pickup gate
function stageProgress(stage) {
  switch (stage) {
    case 'CONFIRMED':
    case 'PREPARING':
      return 0;
    case 'RIDER_ASSIGNED':
      return 0.05;
    case 'OUT_FOR_DELIVERY':
      return 0.55;
    case 'AT_PICKUP_POINT':
      return 1;
    case 'COMPLETED':
      return 1;
    default:
      return 0;
  }
}

function stageEta(stage) {
  switch (stage) {
    case 'CONFIRMED':
    case 'PREPARING':
      return 'Waiting for rider';
    case 'RIDER_ASSIGNED':
      return '6 min';
    case 'OUT_FOR_DELIVERY':
      return '3 min';
    case 'AT_PICKUP_POINT':
      return 'Arrived';
    case 'COMPLETED':
      return 'Delivered';
    default:
      return '—';
  }
}

// Interpolate a point along a straight line (good enough for a campus demo)
function lerp(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// ─── Auto-fit map to show both pins ───
function FitBounds({ points }) {
  const map = useMap();
  React.useEffect(() => {
    if (!points || points.length < 2) return;
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
  }, [map, points]);
  return null;
}

export function RouteMap({
  size = 'lg',
  restaurant = 'Biryani House',
  pickupPoint = 'Hostel Gate 1',
  deliveryStage = 'CONFIRMED',
  riderName = 'Ravi',
  animate = true,
}) {
  // Stable coordinate refs (avoid inline objects → infinite loop) [citation:2]
  const startCoords = useMemo(
    () => RESTAURANT_COORDS[restaurant] || DEFAULT_RESTAURANT,
    [restaurant]
  );
  const endCoords = useMemo(
    () => PICKUP_COORDS[pickupPoint] || DEFAULT_PICKUP,
    [pickupPoint]
  );

  const progress = stageProgress(deliveryStage);
  const riderCoords = useMemo(
    () => lerp(startCoords, endCoords, progress),
    [startCoords, endCoords, progress]
  );

  const routeLine = useMemo(
    () => [startCoords, endCoords],
    [startCoords, endCoords]
  );

  // Memoized icons — prevents Leaflet DOM rebuilds 
  const restaurantIcon = useMemo(() => makePinIcon('#282C3F', '🍳'), []);
  const pickupIcon = useMemo(() => makePinIcon('#1BA672', '📍'), []);
  const riderIcon = useMemo(() => makeRiderIcon(), []);

  const heights = {
    lg: 'h-72',
    md: 'h-48',
    sm: 'h-36',
  };
  const heightClass = heights[size] || heights.lg;

  const showRider = size !== 'sm';
  const eta = stageEta(deliveryStage);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-swiggy-border bg-slate-900 shadow-soft">
      {/* Map */}
      <div className={heightClass} style={{ width: '100%' }}>
        <MapContainer
          center={startCoords}
          zoom={15}
          scrollWheelZoom={false}
          dragging={size !== 'sm'}
          zoomControl={false}
          attributionControl={false}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; OpenStreetMap contributors'
          />

          <FitBounds points={[startCoords, endCoords]} />

          {/* Route line */}
          <Polyline
            positions={routeLine}
            pathOptions={{
              color: '#FC8019',
              weight: 4,
              opacity: 0.85,
              dashArray: animate ? '8 10' : null,
            }}
          />

          {/* Restaurant pin */}
          <Marker position={startCoords} icon={restaurantIcon}>
            <Popup>
              <strong>{restaurant}</strong>
              <br />
              Kitchen pickup point
            </Popup>
          </Marker>

          {/* Pickup gate pin */}
          <Marker position={endCoords} icon={pickupIcon}>
            <Popup>
              <strong>{pickupPoint}</strong>
              <br />
              Shared drop point
            </Popup>
          </Marker>

          {/* Rider marker — only on lg/md */}
          {showRider ? (
            <Marker position={riderCoords} icon={riderIcon}>
              <Popup>
                <strong>{riderName}</strong>
                <br />
                {eta}
              </Popup>
            </Marker>
          ) : null}
        </MapContainer>
      </div>

      {/* Overlay: top-left rider + stage */}
      {showRider ? (
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-xl bg-swiggy-charcoal/90 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm">
          <span className="text-swiggy-orange">🛵</span>
          <span>{riderName} • On Route</span>
        </div>
      ) : null}

      {/* Overlay: top-right ETA */}
      <div className="pointer-events-none absolute right-3 top-3 rounded-xl bg-swiggy-orange px-3 py-1.5 text-[11px] font-extrabold text-white shadow-soft">
        {eta}
      </div>

      {/* Overlay: bottom strip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-swiggy-charcoal/90 to-transparent px-3 pb-2.5 pt-8 text-[10px] font-semibold text-white">
        <span className="inline-flex items-center gap-1">
          <span className="text-swiggy-orange">1</span> drop
        </span>
        <span className="text-emerald-300">₹0 extra delivery</span>
      </div>
    </div>
  );
}