'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SITE } from '@/config/site';
import ThemeSwitcher from './ThemeSwitcher';
import { useAuth } from '@/lib/auth-client';
import { fmtDate } from '@/lib/format';

export function TopBar() {
  const { user, membership } = useAuth();
  const active = membership?.premium || false;
  const expiresAt = membership?.expiresAt;
  return (
    <header
      className="sticky top-0 z-30 backdrop-blur"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg) 85%, transparent)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
          <span
            className="grid h-8 w-8 place-items-center rounded-xl text-sm"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--accent)',
            }}
          >
            Э
          </span>
          {SITE.name}
        </Link>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <Link
            href={user ? '/dashboard' : '/login'}
            aria-label={user ? 'Хяналтын самбар' : 'Нэвтрэх'}
            title={user ? `${user.fullName || user.phone}${user.grade ? `, ${user.grade}-р анги` : ''}` : 'Нэвтрэх / Бүртгүүлэх'}
            className="grid h-8 w-8 place-items-center overflow-hidden rounded-full text-sm font-bold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--accent)',
            }}
          >
            {user ? (user.avatar ? <img src={user.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : (user.fullName?.[0] || `${user.grade || ''}` || '👤')) : '👤'}
          </Link>
          <Link
            href="/unlock"
            className="rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap"
            style={
              active
                ? { backgroundColor: 'color-mix(in srgb, #10b981 18%, var(--surface))', color: '#0e9f6e', border: '1px solid #10b981' }
                : {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--text)',
                    border: '1px solid var(--accent)',
                  }
            }
          >
            {active ? `Эрх ${fmtDate(expiresAt)} хүртэл` : 'Эрх авах'}
          </Link>
        </div>
      </div>
    </header>
  );
}

const ITEMS = [
  { href: '/', label: 'Нүүр', icon: '🏠', match: (p) => p === '/' },
  { href: '/exams', label: 'Тест', icon: '📝', match: (p) => p.startsWith('/exam') },
  { href: '/practice', label: 'Дасгал', icon: '🎯', match: (p) => p.startsWith('/practice') },
  { href: '/dashboard', label: 'Самбар', icon: '📊', match: (p) => p.startsWith('/dashboard') || p.startsWith('/profile') },
];

export function BottomNav() {
  const path = usePathname() || '/';
  // Hide while taking a quiz so nothing competes with the question.
  if (/^\/(exam\/|practice\/[^/]+\/)/.test(path)) return null;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 backdrop-blur md:hidden"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface) 95%, transparent)',
        borderTop: '1px solid var(--border)',
      }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-4 px-2 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-1.5">
        {ITEMS.map((it) => {
          const on = it.match(path);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={on ? 'page' : undefined}
                className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: on ? 'var(--accent-soft)' : 'transparent',
                  color: on ? 'var(--text)' : 'var(--muted)',
                  border: on ? '1px solid var(--accent)' : '1px solid transparent',
                }}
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
