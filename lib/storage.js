'use client';
// Everything the browser remembers lives here: practice progress, exam
// results and the unlocked plan. All data stays on the visitor's device.
// When a user is logged in (lib/auth.js), data is scoped to their phone
// number so switching accounts switches progress too:
//   eesh:progress:v1:99112345      → per-user
//   eesh:progress:v1               → anonymous (no login), also the legacy key
// The anonymous/legacy key is migrated into the user's key on first
// login so nothing is lost. A real backend can later replace these
// localStorage read/writes with API calls per user.
import { useEffect, useState } from 'react';
import { PLANS, ACCESS_CODES, EESH_DATE } from '@/config/access';
import { sessionPhone } from '@/lib/user';

const PROGRESS_KEY = 'eesh:progress:v1'; // { "topic/LEVEL": { done: { qid: { a, ok } } } }
const EXAMS_KEY = 'eesh:exams:v1'; // { examId: { score, total, at } }
const ACCESS_KEY = 'eesh:access:v1'; // { planType, expiresAt, code }
const EVT = 'eesh:change';
const EMPTY = {};

// Scoped key: `base` for anonymous visitors, `base:<phone>` when logged in.
function scopedKey(base) {
  const phone = typeof window === 'undefined' ? null : sessionPhone();
  return phone ? `${base}:${phone}` : base;
}

// Copy any anonymous/legacy data into the freshly logged-in user's scope
// (only for keys the user doesn't have yet). Called on auth change.
export function migrateLegacyData(phone) {
  if (!phone) return;
  [PROGRESS_KEY, EXAMS_KEY, ACCESS_KEY].forEach((base) => {
    try {
      const legacyRaw = window.localStorage.getItem(base);
      if (!legacyRaw) return;
      const legacy = JSON.parse(legacyRaw);
      if (!legacy || !Object.keys(legacy).length) return;
      const userKey = `${base}:${phone}`;
      const userRaw = window.localStorage.getItem(userKey);
      const user = userRaw ? JSON.parse(userRaw) : {};
      window.localStorage.setItem(userKey, JSON.stringify({ ...legacy, ...user }));
    } catch {
      /* corrupt data: skip */
    }
  });
}

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(scopedKey(key));
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(scopedKey(key));
    else window.localStorage.setItem(scopedKey(key), JSON.stringify(value));
    window.dispatchEvent(new Event(EVT));
  } catch {
    /* private mode / quota: ignore */
  }
}

// Reads after mount (so server and first client render match) and stays live.
// Also re-reads when the logged-in user changes (auth event).
function useStore(key, fallback) {
  const [value, setValue] = useState(fallback);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => setValue(read(key, fallback));
    load();
    setReady(true);
    window.addEventListener(EVT, load);
    window.addEventListener('storage', load);
    window.addEventListener('niigemdy:auth', load);
    return () => {
      window.removeEventListener(EVT, load);
      window.removeEventListener('storage', load);
      window.removeEventListener('niigemdy:auth', load);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, ready];
}

/* ── Practice progress ─────────────────────────────────── */
export const useProgress = () => useStore(PROGRESS_KEY, EMPTY)[0];

export const getSetAnswers = (setKey) => read(PROGRESS_KEY, {})[setKey]?.done || {};

export function markAnswered(setKey, qid, letter, ok) {
  const all = read(PROGRESS_KEY, {});
  const done = { ...(all[setKey]?.done || {}), [qid]: { a: letter, ok: ok ? 1 : 0 } };
  write(PROGRESS_KEY, { ...all, [setKey]: { done, updatedAt: Date.now() } });
}

export function resetSet(setKey) {
  const { [setKey]: _removed, ...rest } = read(PROGRESS_KEY, {});
  write(PROGRESS_KEY, rest);
}

/* ── Exam results ──────────────────────────────────────── */
export const useExamResults = () => useStore(EXAMS_KEY, EMPTY)[0];

export function saveExamResult(examId, result) {
  write(EXAMS_KEY, { ...read(EXAMS_KEY, {}), [examId]: { ...result, at: Date.now() } });
}

/* ── Paid access (manual unlock) ───────────────────────── */
const CODES = Object.fromEntries(
  Object.entries(ACCESS_CODES).map(([k, v]) => [k.replace(/\s+/g, '').toUpperCase(), v])
);

export function useAccess() {
  const [raw, ready] = useStore(ACCESS_KEY, null);
  return {
    ready,
    active: !!raw && raw.expiresAt > Date.now(),
    planType: raw?.planType || null,
    expiresAt: raw?.expiresAt || null,
  };
}

export function redeemCode(input) {
  const code = String(input || '').replace(/\s+/g, '').toUpperCase();
  if (!code) return { ok: false, error: 'Кодоо оруулна уу.' };

  const plan = PLANS.find((p) => p.id === CODES[code]);
  if (!plan || plan.id === 'free') return { ok: false, error: 'Код олдсонгүй. Үсэг, тоо, зураасаа шалгаад дахин оролдоно уу.' };

  const cur = read(ACCESS_KEY, null);
  const active = !!cur && cur.expiresAt > Date.now();

  // UNTIL ЭЕШ expires at the configured exam date instead of after N days.
  if (plan.untilEesh) {
    const examEnd = EESH_DATE ? new Date(`${EESH_DATE}T23:59:59+08:00`).getTime() : null;
    if (!examEnd || examEnd <= Date.now()) {
      return { ok: false, error: 'ЭЕШ-ийн огноо тохируулагдаагүй тул энэ багцыг одоо идэвхжүүж чадахгүй.' };
    }
    if (cur && cur.code === code && active) {
      return { ok: true, already: true, plan, expiresAt: cur.expiresAt };
    }
    const expiresAt = active ? Math.max(cur.expiresAt, examEnd) : examEnd;
    write(ACCESS_KEY, { planType: plan.id, expiresAt, code, redeemedAt: Date.now() });
    return { ok: true, plan, expiresAt };
  }

  if (cur && cur.code === code) {
    return active
      ? { ok: true, already: true, plan, expiresAt: cur.expiresAt }
      : { ok: false, error: 'Энэ код өмнө нь ашиглагдаж, хугацаа нь дууссан байна.' };
  }
  const expiresAt = (active ? cur.expiresAt : Date.now()) + plan.days * 86400000;
  write(ACCESS_KEY, { planType: plan.id, expiresAt, code, redeemedAt: Date.now() });
  return { ok: true, plan, expiresAt };
}

export const clearAccess = () => write(ACCESS_KEY, null);
