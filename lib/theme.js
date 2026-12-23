'use client';

// NIIGEMDY THEME SYSTEM
// 7 palettes × Light / Dark / System.
// applyTheme() resolves the palette × mode and writes the CSS variables
// (--bg, --accent, --text, ...) the whole app is styled with.

export const PALETTES = [
  {
    id: 'soft-red',
    label: 'Red',
    dot: '#f47174',
    light: '#fff1f1',
    darkAccent: '#a30000',
  },
  {
    id: 'soft-orange',
    label: 'Orange',
    dot: '#ffab75',
    light: '#fff5ed',
    darkAccent: '#ff8000',
  },
  {
    id: 'soft-yellow',
    label: 'Yellow',
    dot: '#fff5c2',
    light: '#fffbea',
    darkAccent: '#ffe100',
  },
  {
    id: 'soft-green',
    label: 'Green',
    dot: '#b6e090',
    light: '#f3faeb',
    darkAccent: '#00bd7b',
  },
  {
    id: 'baby-blue',
    label: 'Baby Blue',
    dot: '#c2feff',
    light: '#effaff',
    darkAccent: '#00bcf0',
  },
  {
    id: 'soft-purple',
    label: 'Purple',
    dot: '#ccb8ff',
    light: '#f6f1ff',
    darkAccent: '#7100c2',
  },
  {
    id: 'baby-pink',
    label: 'Pink',
    dot: '#ffc7da',
    light: '#fff1f6',
    darkAccent: '#ff4d9d',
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
      palette: PALETTES.some((x) => x.id === p.palette) ? p.palette : DEFAULT_PREFS.palette,
      mode: MODES.some((x) => x.id === p.mode) ? p.mode : DEFAULT_PREFS.mode,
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
    background: resolvedMode === 'light' ? selected.light : '#191b20',
    accent: resolvedMode === 'light' ? selected.dot : selected.darkAccent,
    isDark: resolvedMode === 'dark',
  };
}

export function applyTheme(palette, mode) {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const theme = resolveTheme(palette, mode);

  root.setAttribute('data-theme', theme.id);

  // The user's theme variable names...
  root.style.setProperty('--theme-background', theme.background);
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-text', theme.isDark ? '#f4f5f7' : '#171717');
  root.style.setProperty('--theme-text-secondary', theme.isDark ? '#b7bbc4' : '#55565b');
  root.style.setProperty('--theme-surface', theme.isDark ? '#22252b' : '#ffffff');
  root.style.setProperty('--theme-surface-hover', theme.isDark ? '#2b2f37' : '#f7f7f8');
  root.style.setProperty('--theme-border', theme.isDark ? '#383c45' : '#e9e9ec');
  root.style.setProperty(
    '--theme-accent-soft',
    theme.isDark ? `${theme.accent}22` : `${theme.accent}55`
  );

  // ...and the app's existing variable names, mapped so every styled
  // component follows the theme without editing each one.
  root.style.setProperty('--bg', theme.background);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--text', theme.isDark ? '#f4f5f7' : '#171717');
  root.style.setProperty('--muted', theme.isDark ? '#b7bbc4' : '#55565b');
  root.style.setProperty('--surface', theme.isDark ? '#22252b' : '#ffffff');
  root.style.setProperty('--surface-2', theme.isDark ? '#2b2f37' : '#f7f7f8');
  root.style.setProperty('--border', theme.isDark ? '#383c45' : '#e9e9ec');
  root.style.setProperty(
    '--accent-soft',
    theme.isDark ? `${theme.accent}22` : `${theme.accent}55`
  );
  // Accent text on the accent color: dark text on the pastel light accents.
  root.style.setProperty('--accent-contrast', theme.isDark ? '#ffffff' : '#171717');

  root.style.colorScheme = theme.isDark ? 'dark' : 'light';
}

// Keeps System mode synchronized when device appearance changes.
export function watchSystemTheme(palette, mode) {
  if (typeof window === 'undefined' || mode !== 'system') {
    return () => {};
  }

  const media = window.matchMedia('(prefers-color-scheme: dark)');

  const update = () => applyTheme(palette, mode);

  media.addEventListener('change', update);

  return () => media.removeEventListener('change', update);
}
