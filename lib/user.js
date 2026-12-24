'use client';
// Shared auth storage primitives. Kept separate so lib/storage.js (user-scoped
// data) and lib/auth.js (session logic) never import each other.
// Structure: a real backend can later replace these localStorage read/writes
// with API calls without touching the auth UI.

export const USERS_KEY = 'niigemdy:users:v1'; // { [phone]: { phone, salt, hash, grade, createdAt } }
export const SESSION_KEY = 'niigemdy:session:v1'; // { phone, at }
export const AUTH_EVT = 'niigemdy:auth';

// Mongolian mobile prefixes (8-digit numbers like 9911****).
export const MOBILE_PREFIXES = [
  '50', '53', '55', '66', '70', '75', '76', '77', '78', '79',
  '88', '89', '90', '91', '92', '93', '94', '95', '96', '99',
];

export function readUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
  } catch {
    return {};
  }
}

export function writeUsers(users) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    window.dispatchEvent(new Event(AUTH_EVT));
  } catch {
    /* private mode / quota */
  }
}

export function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
  } catch {
    return null;
  }
}

export function writeSession(session) {
  try {
    if (!session) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    window.dispatchEvent(new Event(AUTH_EVT));
  } catch {
    /* private mode / quota */
  }
}

export const sessionPhone = () => readSession()?.phone || null;

export const normalizePhone = (input) => String(input || '').replace(/\D/g, '');

export function isValidPhone(phone) {
  return /^\d{8}$/.test(phone) && MOBILE_PREFIXES.includes(phone.slice(0, 2));
}
