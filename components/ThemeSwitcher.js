'use client';

import { useEffect, useState, useRef } from 'react';
import { PALETTES, MODES, readPrefs, writePrefs, applyTheme, DEFAULT_PREFS } from '@/lib/theme';

export default function ThemeSwitcher() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const saved = readPrefs();
    if (saved) {
      setPrefs(saved);
      applyTheme(saved.palette, saved.mode);
    }
  }, []);

  // Follow OS light/dark while in System mode.
  useEffect(() => {
    if (prefs.mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme(prefs.palette, 'system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [prefs]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function select(palette, mode) {
    const next = { palette: palette ?? prefs.palette, mode: mode ?? prefs.mode };
    setPrefs(next);
    writePrefs(next.palette, next.mode);
    applyTheme(next.palette, next.mode);
  }

  const active = PALETTES.find((p) => p.id === prefs.palette);

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Загвар сонгох (өнгө, гэрэл/хар)"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--accent)',
          color: 'var(--text)',
        }}
      >
        <span
          className="h-3.5 w-3.5 rounded-full border"
          style={{ background: active?.dot, borderColor: 'var(--accent)' }}
        />
        <span className="hidden sm:inline">{active?.label}</span>
        <span aria-hidden>{prefs.mode === 'dark' ? '🌙' : prefs.mode === 'system' ? '💻' : '☀️'}</span>
      </button>

      {open && (
        <div
          className="absolute right-0 z-40 mt-2 w-64 rounded-2xl p-3 shadow-xl"
          role="dialog"
          aria-label="Загварын тохиргоо"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <p className="mb-2 text-xs font-bold" style={{ color: 'var(--muted)' }}>
            Өнгөний загвар
          </p>
          <div className="grid grid-cols-4 gap-2">
            {PALETTES.map((p) => {
              const on = p.id === prefs.palette;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => select(p.id, undefined)}
                  title={p.label}
                  aria-pressed={on}
                  className="flex h-9 items-center justify-center rounded-xl"
                  style={{
                    background: on ? 'var(--accent-soft)' : 'var(--surface-2)',
                    border: on ? '1.5px solid var(--accent)' : '1px solid var(--border)',
                  }}
                >
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ background: p.dot, boxShadow: '0 0 0 1px rgba(0,0,0,0.15)' }}
                  />
                </button>
              );
            })}
          </div>

          <p className="mb-2 mt-3 text-xs font-bold" style={{ color: 'var(--muted)' }}>
            Гэрэл / Хар / Систем
          </p>
          <div className="grid grid-cols-3 gap-2">
            {MODES.map((m) => {
              const on = m.id === prefs.mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => select(undefined, m.id)}
                  aria-pressed={on}
                  className="rounded-xl px-1 py-1.5 text-[11px] font-semibold"
                  style={{
                    background: on ? 'var(--accent-soft)' : 'var(--surface-2)',
                    border: on ? '1.5px solid var(--accent)' : '1px solid var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span aria-hidden>{m.icon}</span> {m.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
