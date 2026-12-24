'use client';

// NIIGEMDY THEME SYSTEM
// 7 palettes × Light / Dark / System.

export const PALETTES = [
  {
    id: 'soft-red',
    label: 'Red',
    dot: '#f47174',
    light: '#fff1f1',
    accentText: '#171717',
    darkAccent: '#a30000',
    darkAccentText: '#ffffff',
  },
  {
    id: 'soft-orange',
    label: 'Orange',
    dot: '#ffab75',
    light: '#fff5ed',
    accentText: '#171717',
    darkAccent: '#ff8000',
    darkAccentText: '#171717',
  },
  {
    id: 'soft-yellow',
    label: 'Yellow',
    dot: '#fff5c2',
    light: '#fffbea',
    accentText: '#171717',
    darkAccent: '#ffe100',
    darkAccentText: '#171717',
  },
  {
    id: 'soft-green',
    label: 'Green',
    dot: '#b6e090',
    light: '#f3faeb',
    accentText: '#171717',
    darkAccent: '#00bd7b',
    darkAccentText: '#171717',
  },
  {
    id: 'baby-blue',
    label: 'Baby Blue',
    dot: '#c2feff',
    light: '#effaff',
    accentText: '#171717',
    darkAccent: '#00bcf0',
    darkAccentText: '#171717',
  },
  {
    id: 'soft-purple',
    label: 'Purple',
    dot: '#ccb8ff',
    light: '#f6f1ff',
    accentText: '#171717',
    darkAccent: '#7100c2',
    darkAccentText: '#ffffff',
  },
  {
    id: 'baby-pink',
    label: 'Pink',
    dot: '#ffc7da',
    light: '#fff1f6',
    accentText: '#171717',
    darkAccent: '#ff4d9d',
    darkAccentText: '#171717',
  },
];

export const MODES = [
  { id: 'light', label: 'Өдөр', icon: '☀️' },
  { id: 'dark', label: 'Шөнө', icon: '🌙' },
  { id: 'system', label: 'Систем', icon: '💻' },
];

export const KEY = 'niigemdy-theme-v5';

export const DEFAULT_PREFS = {
  palette: 'baby-blue',
  mode: 'light',
};

export function readPrefs() {
  if (typeof window === 'undefined') return DEFAULT_PREFS;

  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;

    const p = JSON.parse(raw);

    return {
      palette: PALETTES.some((x) => x.id === p.palette)
        ? p.palette
        : DEFAULT_PREFS.palette,
      mode: MODES.some((x) => x.id === p.mode)
        ? p.mode
        : DEFAULT_PREFS.mode,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(palette, mode) {
  if (typeof window === 'undefined') return;

  localStorage.setItem(KEY, JSON.stringify({ palette, mode }));
}

export function resolveTheme(palette, mode) {
  const selected =
    PALETTES.find((p) => p.id === palette) ||
    PALETTES.find((p) => p.id === DEFAULT_PREFS.palette);

  const resolvedMode =
    mode === 'system'
      ? typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : mode === 'dark'
        ? 'dark'
        : 'light';

  return {
    id: `${selected.id}-${resolvedMode}`,
    palette: selected.id,
    mode: resolvedMode,
    background:
      resolvedMode === 'light' ? selected.light : '#191b20',
    accent:
      resolvedMode === 'light'
        ? selected.dot
        : selected.darkAccent,
    accentText:
      resolvedMode === 'light'
        ? selected.accentText
        : selected.darkAccentText,
    isDark: resolvedMode === 'dark',
  };
}

export function applyTheme(palette, mode) {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const theme = resolveTheme(palette, mode);

  root.setAttribute('data-theme', theme.id);

  const text = theme.isDark ? '#f4f5f7' : '#171717';
  const muted = theme.isDark ? '#b7bbc4' : '#55565b';
  const surface = theme.isDark ? '#22252b' : '#ffffff';
  const surface2 = theme.isDark ? '#2b2f37' : '#f7f7f8';
  const border = theme.isDark ? '#383c45' : '#e9e9ec';

  // Main semantic variables
  root.style.setProperty('--bg', theme.background);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--text', text);
  root.style.setProperty('--muted', muted);
  root.style.setProperty('--surface', surface);
  root.style.setProperty('--surface-2', surface2);
  root.style.setProperty('--border', border);

  // Accessible accent colors
  root.style.setProperty('--accent-text', theme.accentText);
  root.style.setProperty('--accent-contrast', theme.accentText);

  root.style.setProperty(
    '--accent-soft',
    theme.isDark
      ? `${theme.accent}26`
      : `${theme.accent}55`
  );

  // Backward compatibility with existing theme variables
  root.style.setProperty('--theme-background', theme.background);
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-text', text);
  root.style.setProperty('--theme-text-secondary', muted);
  root.style.setProperty('--theme-surface', surface);
  root.style.setProperty('--theme-surface-hover', surface2);
  root.style.setProperty('--theme-border', border);
  root.style.setProperty('--theme-accent-text', theme.accentText);
  root.style.setProperty(
    '--theme-accent-soft',
    theme.isDark
      ? `${theme.accent}26`
      : `${theme.accent}55`
  );

  root.style.colorScheme = theme.isDark ? 'dark' : 'light';
}

// Keeps System mode synchronized with device appearance.
export function watchSystemTheme(palette, mode) {
  if (typeof window === 'undefined' || mode !== 'system') {
    return () => {};
  }

  const media = window.matchMedia('(prefers-color-scheme: dark)');

  const update = () => applyTheme(palette, mode);

  media.addEventListener('change', update);

  return () => media.removeEventListener('change', update);
}