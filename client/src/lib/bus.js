// client/src/lib/bus.js
const CHANNEL = 'swiggy_splitz_demo';
let _bc = null;

function getChannel() {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!_bc) _bc = new BroadcastChannel(CHANNEL);
  return _bc;
}

export function publish(event, payload) {
  const bc = getChannel();
  if (!bc) return;
  try {
    bc.postMessage({ event, payload, at: Date.now() });
  } catch {}
}

export function subscribe(handler) {
  const bc = getChannel();
  if (!bc) return () => {};
  const onMsg = (e) => {
    try {
      handler(e.data);
    } catch {}
  };
  bc.addEventListener('message', onMsg);
  return () => bc.removeEventListener('message', onMsg);
}

export const flagKey = (requestId) => `splitz_joiner_accepted_${requestId}`;

export function setJoinerAccepted(requestId, byName) {
  try {
    localStorage.setItem(
      flagKey(requestId),
      JSON.stringify({ by: byName || 'Student B', at: Date.now() })
    );
  } catch {}
  publish('joiner_accepted', { requestId, by: byName || 'Student B' });
}

export function getJoinerAccepted(requestId) {
  try {
    const raw = localStorage.getItem(flagKey(requestId));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearJoinerAccepted(requestId) {
  try {
    localStorage.removeItem(flagKey(requestId));
  } catch {}
  publish('joiner_accept_cleared', { requestId });
}

export function clearAllFlags() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('splitz_joiner_accepted_')) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {}
}