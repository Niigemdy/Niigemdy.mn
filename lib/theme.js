'use client';

// NIIGEMDY THEME SYSTEM
// 7 palettes × Light / Dark / System.
// applyTheme() resolves the palette × mode and writes the semantic CSS
// variables the whole app is styled with:
//   --bg, --surface, --surface-2, --text, --muted, --border,
//   --accent, --accent-text, --accent-soft, --accent-contrast
// --accent-text is the readable text color ON the accent color
// (light text on saturated accents, dark text on pale accents).

export const PALETTES = [
  {
    id: 'soft-red',
    label: 'Red',
    dot: '#e8525a',        // slightly concentrated (was #f47174)
    light: '#fff1f1',
    accentText: '#ffffff', // white reads well on the concentrated red
    darkAccent: '#ff5d61',
  },
  {
    id: 'soft-orange',
    label: 'Orange',
    dot: '#ff8c42',
    light: '#fff5ed',
    accentText: '#ffffff',
    darkAccent: '#ff9a4d',
  },
  {
    id: 'soft-yellow',
    label: 'Yellow',
    dot: '#f5c400',        // saturated gold — was the near-white #fff5c2
    light: '#fffbea',
    accentText: '#171717', // dark text on gold, never white-on-yellow
    darkAccent: '#ffdf3d',
  },
  {
    id: 'soft-green',
    label: 'Green',
    dot: '#4caf6e',        // concentrated (was the pale #b6e090)
    light: '#f3faeb',
    accentText: '#ffffff',
    darkAccent: '#2ecc77',
  },
  {
    id: 'baby-blue',
    label: 'Baby Blue',
    dot: '#0aa2c0',        // saturated cyan — was the near-white #c2feff
    light: '#effaff',
    accentText: '#ffffff',
    darkAccent: '#38c6f5',
  },
  {
    id: 'soft-purple',
    label: 'Purple',
    dot: '#9d7bff',        // concentrated (was #ccb8ff)
    light: '#f6f1ff',
    accentText: '#ffffff',
    darkAccent: '#a585ff',
  },
  {
    id: 'baby-pink',
    label: 'Pink',
    dot: '#ff77b2',        // concentrated (was #ffc7da)
    light: '#fff1f6',
    accentText: '#ffffff',
    darkAccent: '#ff6fb3',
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
    accentText: resolvedMode === 'light' ? selected.accentText : '#ffffff',
    isDark: resolvedMode === 'dark',
  };
}

export function applyTheme(palette, mode) {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const theme = resolveTheme(palette, mode);

  root.setAttribute('data-theme', theme.id);

  root.style.setProperty('--bg', theme.background);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--text', theme.isDark ? '#f4f5f7' : '#171717');
  root.style.setProperty('--muted', theme.isDark ? '#b7bbc4' : '#55565b');
  root.style.setProperty('--surface', theme.isDark ? '#22252b' : '#ffffff');
  root.style.setProperty('--surface-2', theme.isDark ? '#2b2f37' : '#f7f7f8');
  root.style.setProperty('--border', theme.isDark ? '#383c45' : '#e9e9ec');
  // Soft accent tint for backgrounds: dark a faint glow, light a stronger
  // tint of the (now saturated) accent.
  root.style.setProperty(
    '--accent-soft',
    theme.isDark ? `${theme.accent}26` : `${theme.accent}2e`
  );
  // Text on accent-colored surfaces (primary buttons, active pills, badges).
  root.style.setProperty('--accent-contrast', theme.accentText);
  root.style.setProperty('--accent-text', theme.accentText);
  // User's original variable names kept in sync for compatibility.
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-accent-text', theme.accentText);
  root.style.setProperty('--theme-background', theme.background);
  root.style.setProperty('--theme-text', theme.isDark ? '#f4f5f7' : '#171717');
  root.style.setProperty('--theme-text-secondary', theme.isDark ? '#b7bbc4' : '#55565b');
  root.style.setProperty('--theme-surface', theme.isDark ? '#22252b' : '#ffffff');
  root.style.setProperty('--theme-surface-hover', theme.isDark ? '#2b2f37' : '#f7f7f8');
  root.style.setProperty('--theme-border', theme.isDark ? '#383c45' : '#e9e9ec');
  root.style.setProperty('--theme-accent-soft', theme.isDark ? `${theme.accent}26` : `${theme.accent}2e`);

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
