'use client';
// Theme store: 8 palettes × Light/Dark/System modes, persisted in localStorage.
// The actual <style> palettes live in app/globals.css as [data-theme="..."].

export const PALETTES = [
  { id: 'soft-red', label: 'Сүүл улаан', dot: '#d9534f' },
  { id: 'soft-orange', label: 'Сүүл шаргал', dot: '#e8873a' },
  { id: 'soft-yellow', label: 'Сүүлшар', dot: '#c9a227' },
  { id: 'soft-green', label: 'Сүүл ногоон', dot: '#2f9e5e' },
  { id: 'code-blue', label: 'Код блю', dot: '#1f5fd0' },
  { id: 'baby-blue', label: 'Хүүхэлдэй цэнхэр', dot: '#7db4dd' },
  { id: 'soft-purple', label: 'Сүүл ягаан', dot: '#7a5bbf' },
  { id: 'baby-pink', label: 'Хүүхэлдэй ягаан', dot: '#d47f93' },
];

export const MODES = [
  { id: 'light', label: 'Өдөр', icon: '☀️' },
  { id: 'dark', label: 'Шөнө', icon: '🌙' },
  { id: 'system', label: 'Систем', icon: '💻' },
];

const KEY = 'niigemdy-theme-v2'; // { palette: 'soft-red', mode: 'light' | 'dark' | 'system' }

export function readPrefs() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (PALETTES.some((x) => x.id === p.palette) && MODES.some((m) => m.id === p.mode)) return p;
  } catch {}
  return null;
}

export function writePrefs(palette, mode) {
  window.localStorage.setItem(KEY, JSON.stringify({ palette, mode }));
}

export function resolveTheme(palette, mode) {
  const pal = PALETTES.some((p) => p.id === palette) ? palette : 'code-blue';
  let m = mode;
  if (m === 'system')
    m = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  if (m !== 'dark' && m !== 'light') m = 'light';
  return `${pal}-${m}`;
}

export function applyTheme(palette, mode) {
  document.documentElement.setAttribute('data-theme', resolveTheme(palette, mode));
}

export const DEFAULT_PREFS = { palette: 'code-blue', mode: 'light' };
