
'use client';

import { useEffect, useRef, useState } from 'react';

import {
  PALETTES,
  MODES,
  readPrefs,
  writePrefs,
  applyTheme,
  DEFAULT_PREFS,
  type PaletteId,
  type ThemeMode,
} from '@/lib/theme';

type ThemePrefs = {
  palette: PaletteId;
  mode: ThemeMode;
};

export default function ThemeSwitcher() {
  const [prefs, setPrefs] = useState<ThemePrefs>(DEFAULT_PREFS);
  const [open, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const boxRef = useRef<HTMLDivElement | null>(null);

  // Load saved preferences after mounting.
  useEffect(() => {
    const saved = readPrefs();

    setPrefs(saved);
    setHydrated(true);
  }, []);

  // Apply and save every preference change.
  useEffect(() => {
    if (!hydrated) return;

    applyTheme(prefs.palette, prefs.mode);
    writePrefs(prefs.palette, prefs.mode);
  }, [prefs, hydrated]);

  // Follow device appearance when System mode is selected.
  useEffect(() => {
    if (!hydrated || prefs.mode !== 'system') return;

    const media = window.matchMedia(
      '(prefers-color-scheme: dark)'
    );

    const updateTheme = () => {
      applyTheme(prefs.palette, 'system');
    };

    updateTheme();

    media.addEventListener('change', updateTheme);

    return () => {
      media.removeEventListener('change', updateTheme);
    };
  }, [prefs.palette, prefs.mode, hydrated]);

  // Close menu when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        boxRef.current &&
        !boxRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  // Update palette or mode independently.
  function select(
    palette?: PaletteId,
    mode?: ThemeMode
  ) {
    setPrefs((previous) => ({
      palette: palette ?? previous.palette,
      mode: mode ?? previous.mode,
    }));
  }

  const active = PALETTES.find(
    (palette) => palette.id === prefs.palette
  );

  return (
    <div className="relative" ref={boxRef}>
      {/* Theme switcher button */}
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-label="Загвар сонгох"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition-all hover:opacity-80"
        style={{
          background: 'var(--theme-surface)',
          border: '1px solid var(--theme-border)',
          color: 'var(--theme-text)',
        }}
      >
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-full"
          style={{
            background: active?.dot,
            boxShadow: '0 0 0 1px var(--theme-border)',
          }}
        />

        <span className="hidden sm:inline">
          {active?.label ?? 'Baby Blue'}
        </span>

        <span aria-hidden="true">
          {prefs.mode === 'dark'
            ? '🌙'
            : prefs.mode === 'system'
              ? '💻'
              : '☀️'}
        </span>
      </button>

      {/* Settings dropdown */}
      {open && (
        <div
          className="absolute right-0 z-50 mt-2 w-64 rounded-2xl p-3 shadow-xl"
          role="dialog"
          aria-label="Загварын тохиргоо"
          style={{
            background: 'var(--theme-surface)',
            border: '1px solid var(--theme-border)',
            color: 'var(--theme-text)',
          }}
        >
          {/* Palette selection */}
          <p
            className="mb-2 text-xs font-bold"
            style={{ color: 'var(--theme-text-secondary)' }}
          >
            Өнгөний загвар
          </p>

          <div className="grid grid-cols-4 gap-2">
            {PALETTES.map((palette) => {
              const selected = palette.id === prefs.palette;

              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => select(palette.id)}
                  title={palette.label}
                  aria-label={`${palette.label} өнгө сонгох`}
                  aria-pressed={selected}
                  className="flex h-10 items-center justify-center rounded-xl transition-all hover:scale-105"
                  style={{
                    background: selected
                      ? 'var(--theme-accent-soft)'
                      : 'var(--theme-surface-hover)',
                    border: selected
                      ? '2px solid var(--theme-accent)'
                      : '1px solid var(--theme-border)',
                  }}
                >
                  <span
                    className="h-5 w-5 rounded-full"
                    style={{
                      background: palette.dot,
                      boxShadow: selected
                        ? '0 0 0 2px var(--theme-surface), 0 0 0 3px var(--theme-accent)'
                        : '0 0 0 1px rgba(0,0,0,0.12)',
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Mode selection */}
          <p
            className="mb-2 mt-4 text-xs font-bold"
            style={{ color: 'var(--theme-text-secondary)' }}
          >
            Гэрлийн тохиргоо
          </p>

          <div className="grid grid-cols-3 gap-2">
            {MODES.map((mode) => {
              const selected = mode.id === prefs.mode;

              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => select(undefined, mode.id)}
                  aria-pressed={selected}
                  className="rounded-xl px-1 py-2 text-[11px] font-semibold transition-all hover:opacity-80"
                  style={{
                    background: selected
                      ? 'var(--theme-accent-soft)'
                      : 'var(--theme-surface-hover)',
                    border: selected
                      ? '1.5px solid var(--theme-accent)'
                      : '1px solid var(--theme-border)',
                    color: 'var(--theme-text)',
                  }}
                >
                  <span aria-hidden="true">{mode.icon}</span>
                  {' '}
                  {mode.label}
                </button>
              );
            })}
          </div>

          {/* Current selection */}
          <div
            className="mt-3 rounded-xl px-3 py-2 text-[11px]"
            style={{
              background: 'var(--theme-surface-hover)',
              color: 'var(--theme-text-secondary)',
            }}
          >
            Сонгосон загвар: {' '}
            <strong style={{ color: 'var(--theme-text)' }}>
              {active?.label} · {
                prefs.mode === 'light'
                  ? 'Өдөр'
                  : prefs.mode === 'dark'
                    ? 'Шөнө'
                    : 'Систем'
              }
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}
