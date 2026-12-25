'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-client';
import { fmtDate, fmtTime } from '@/lib/format';

// Student dashboard: plan status, XP/badges, recent results, target ЭЕШ,
// announcements. All numbers come from the API — nothing is fabricated.

function Stat({ label, value, tone }) {
  return (
    <div className="card p-3 text-center sm:p-4">
      <p className="text-xl font-extrabold sm:text-2xl" style={{ color: tone || 'var(--accent)' }}>{value}</p>
      <p className="mt-0.5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>{label}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { user, membership, ready, logout } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [resR, resB, resA] = await Promise.all([
        fetch('/api/results', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
        fetch('/api/badges', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
        fetch('/api/announcements', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      ]);
      setData({ results: resR?.results || [], badges: resB || [], announcements: resA?.announcements || [] });
    })();
  }, [user?.id, membership?.plan]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ready && !user) {
    return (
      <div className="card space-y-4 p-6 text-center">
        <p className="font-bold">Хяналтын самбарт хүрэхийн тулд нэвтэрч орно уу.</p>
        <Link href="/login" className="btn btn-primary w-full">Нэвтрэх</Link>
      </div>
    );
  }
  if (!ready || !user) return <div className="card h-64 animate-pulse" style={{ background: 'var(--surface-2)' }} />;

  const results = data?.results || [];
  const best = results.reduce((m, r) => Math.max(m, r.total ? Math.round((r.score / r.total) * 100) : 0), 0);
  const badges = (data?.badges || []).filter((b) => b.awarded);
  const target = user.targetScore;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl text-xl font-extrabold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
          {user.avatar ? <img src={user.avatar} alt="" className="h-full w-full object-cover" /> : (user.fullName?.[0] || '👤')}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold tracking-tight">Сайн байна уу, {user.fullName?.split(/\s+/)[0] || 'бэлдэгч'}!</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {user.grade ? `${user.grade}-р анги · ` : ''}{membership.premium ? `${membership.planName}, ${fmtDate(membership.expiresAt)} хүртэл` : 'FREE төлөвлөгөө'}
          </p>
        </div>
        <Link href="/profile" className="ml-auto round-btn shrink-0" aria-label="Профайл">✏️</Link>
      </div>

      {(data?.announcements || []).filter((a) => a.active).slice(0, 1).map((a) => (
        <div key={a.id} className="inset-panel p-4">
          <p className="text-xs font-extrabold" style={{ color: 'var(--accent)' }}>📢 {a.title}</p>
          <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{a.body}</p>
        </div>
      ))}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Stat label="Нийт XP" value={user.xp} />
        <Stat label="Сорил" value={results.length} />
        <Stat label="Дээд %" value={best ? `${best}%` : '—'} tone="#0e9f6e" />
      </div>

      <section className="card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Миний зорилт</h2>
          <span className="badge badge-on-accent">{target ? `ЭЕШ ${target}` : 'Зорилт тодорхойгүй'}</span>
        </div>
        {target ? (
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            Зорилтот оноо <b style={{ color: 'var(--text)' }}>{target}</b>-д хүрэхийн тулд өнөөдөр өдөр тутмын дасгал хийгээрэй.
          </p>
        ) : (
          <Link href="/profile" className="btn btn-soft w-full !py-2 !text-xs">Зорилтот оноогоо тохируулах</Link>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Link href="/exams" className="btn btn-primary !py-2.5 !text-sm">Үнэгүй оношилгоо өгөх</Link>
          <Link href="/practice" className="btn btn-soft !py-2.5 !text-sm">Дасгал хийх</Link>
        </div>
      </section>

      {badges.length > 0 && (
        <section className="card space-y-3 p-5">
          <h2 className="text-sm font-extrabold">Миний одон медаль ({badges.length})</h2>
          <div className="flex flex-wrap gap-2">
            {badges.map((b) => (
              <span key={b.code} className="badge" title={b.description}>🏅 {b.title}</span>
            ))}
          </div>
        </section>
      )}

      <section className="card space-y-3 p-5">
        <h2 className="text-sm font-extrabold">Сүүлийн дүн</h2>
        {results.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--muted)' }}>Хараахан сорил өгөөгүй байна. Үнэгүй оношилгоогоос эхэлнэ үү!</p>
        ) : (
          <div className="space-y-2">
            {results.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--surface-2)' }}>
                <span className="truncate font-semibold">{r.set_id}</span>
                <span className="shrink-0 font-extrabold" style={{ color: 'var(--accent)' }}>{r.score}/{r.total}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {!membership.premium && (
        <section className="card space-y-3 p-5 text-center">
          <h2 className="text-sm font-extrabold">Бүх эрхийг нээгээрэй</h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            Бүх хувилбар, тайлбар, дасгалын сан — таны зорилгод хүрэхэд л танд хэрэгтэй.
          </p>
          <Link href="/unlock" className="btn btn-primary w-full">Багц үзэх</Link>
        </section>
      )}

      <button className="w-full py-2 text-center text-xs font-bold" style={{ color: 'var(--muted)' }} onClick={() => logout()}>
        Гарах
      </button>
    </div>
  );
}
