'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SITE } from '@/config/site';
import ThemeSwitcher from "./ThemeSwitcher";
import { useAccess } from '@/lib/storage';
import { fmtDate } from '@/lib/format';

export function TopBar() {
  const { ready, active, expiresAt } = useAccess();
  return (
    <header className="sticky top-0 z-30 border-b border-violet-100 bg-canvas/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-200 text-sm text-violet-800">Э</span>
          {SITE.name}
        </Link>
        <Link
          href="/unlock"
          className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
            ready && active ? 'bg-emerald-100 text-emerald-800' : 'bg-violet-100 text-violet-700'
          }`}
        >
          {ready && active ? `Эрх ${fmtDate(expiresAt)} хүртэл` : 'Эрх авах'}
        </Link>
      </div>
    </header>
  );
}

const ITEMS = [
  { href: '/', label: 'Нүүр', icon: '🏠', match: (p) => p === '/' },
  { href: '/exams', label: 'Тест', icon: '📝', match: (p) => p.startsWith('/exam') },
  { href: '/practice', label: 'Дасгал', icon: '🎯', match: (p) => p.startsWith('/practice') },
  { href: '/unlock', label: 'Эрх', icon: '🔑', match: (p) => p.startsWith('/unlock') },
];

export function BottomNav() {
  const path = usePathname() || '/';
  // Hide while taking a quiz so nothing competes with the question.
  if (/^\/(exam\/|practice\/[^/]+\/)/.test(path)) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-violet-100 bg-white/95 backdrop-blur md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-4 px-2 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-1.5">
        {ITEMS.map((it) => {
          const on = it.match(path);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={on ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold ${
                  on ? 'bg-violet-100 text-violet-800' : 'text-slate-500'
                }`}
              >
                <span className="text-lg leading-none">{it.icon}</span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
