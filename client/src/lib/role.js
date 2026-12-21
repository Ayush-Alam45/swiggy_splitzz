// client/src/lib/role.js
const ROLE_KEY = 'splitz_role';
const NAME_KEY = 'splitz_name';

export const ROLES = {
  student: {
    key: 'student',
    label: 'Student',
    placeholder: 'e.g. Aarav  or  Priya',
    hint: 'First name is enough — matches Aarav Sharma / Priya Nair',
  },
  restaurant: {
    key: 'restaurant',
    label: 'Restaurant',
    placeholder: 'e.g. Biryani House',
    hint: 'Exact kitchen name — pick from suggestions',
  },
  rider: {
    key: 'rider',
    label: 'Rider',
    placeholder: 'e.g. Ravi',
    hint: 'First name is enough — matches Ravi Kumar',
  },
};

export function getRole() {
  try {
    const r = sessionStorage.getItem(ROLE_KEY);
    return r && ROLES[r] ? r : null;
  } catch {
    return null;
  }
}

export function getName() {
  try {
    return sessionStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function setSession(role, name) {
  try {
    if (role && ROLES[role]) {
      sessionStorage.setItem(ROLE_KEY, role);
      sessionStorage.setItem(NAME_KEY, (name || '').trim());
    }
  } catch {}
}

export function clearRole() {
  try {
    sessionStorage.removeItem(ROLE_KEY);
    sessionStorage.removeItem(NAME_KEY);
  } catch {}
}

/** First-name match: 'Ravi' matches 'Ravi Kumar' and 'ravi' matches 'RAVI' */
export function matchesFirst(fullName, typed) {
  if (!fullName || !typed) return false;
  const a = String(fullName).trim().toLowerCase().split(/\s+/)[0];
  const b = String(typed).trim().toLowerCase().split(/\s+/)[0];
  return a === b;
}

/** Exact-ish restaurant match (case-insensitive, ignores extra spaces) */
export function matchesRestaurant(orderRestaurant, typed) {
  if (!orderRestaurant || !typed) return false;
  const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
  return norm(orderRestaurant) === norm(typed);
}