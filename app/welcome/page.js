'use client';
import { useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-client';

// Full-screen welcome experience after signup + profile setup.
// Tasteful canvas confetti in the palette's accent color — respects the
// student's theme (CSS variables) and Light/Dark mode automatically.

function Confetti() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf, particles = [], running = true;

    const resize = () => { canvas.width = canvas.offsetWidth * devicePixelRatio; canvas.height = canvas.offsetHeight * devicePixelRatio; };
    resize();
    window.addEventListener('resize', resize);

    // Accent color from the live theme; white pieces keep it visible in dark mode.
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#0aa2c0';
    const colors = [accent, accent, '#ffffff', '#ffd166'];

    const spawn = (n, x) => {
      for (let i = 0; i < n; i++) {
        particles.push({
          x: x ?? Math.random() * canvas.width,
          y: -12 * devicePixelRatio,
          vx: (Math.random() - 0.5) * 1.6 * devicePixelRatio,
          vy: (1.4 + Math.random() * 1.8) * devicePixelRatio,
          w: (4 + Math.random() * 5) * devicePixelRatio,
          h: (7 + Math.random() * 6) * devicePixelRatio,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.14,
          color: colors[(Math.random() * colors.length) | 0],
          sway: Math.random() * Math.PI * 2,
          life: 0,
        });
      }
    };
    spawn(110); // initial burst
    const burst = () => spawn(26, Math.random() * canvas.width * 0.5 + canvas.width * 0.25);
    const timer = setInterval(burst, 700);
    const stopMore = setTimeout(() => clearInterval(timer), 4200);

    const step = () => {
      if (!running) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles = particles.filter((p) => p.y < canvas.height + 20);
      for (const p of particles) {
        p.life++;
        p.sway += 0.03;
        p.x += p.vx + Math.sin(p.sway) * 0.6 * devicePixelRatio;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      clearInterval(timer);
      clearTimeout(stopMore);
      window.removeEventListener('resize', resize);
    };
  }, []);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}

export default function WelcomePage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50" style={{ background: 'var(--bg)' }} />}>
      <WelcomeBody />
    </Suspense>
  );
}

function WelcomeBody() {
  const params = useSearchParams();
  const { user, ready } = useAuth();
  const router = useRouter();

  if (ready && !user) {
    return (
      <div className="card space-y-4 p-6 text-center">
        <p className="font-bold">Баяр хүргэх ёслолд нэвтэрч орно уу.</p>
        <Link href="/login" className="btn btn-primary w-full">Нэвтрэх</Link>
      </div>
    );
  }

  const name = params.get('name') || user?.fullName || (user ? 'бэлдэгч' : '');
  const firstName = name.trim().split(/\s+/)[0] || 'бэлдэгч';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <Confetti />

      <div className="relative mx-4 w-full max-w-md space-y-6 text-center">
        <p
          className="mx-auto w-fit rounded-full px-4 py-1.5 text-xs font-bold tracking-wide"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
        >
          {user?.grade ? `${user.grade}-р анги` : 'Шинэ бэлдэгч'}
        </p>

        <div>
          <p className="text-5xl" aria-hidden="true">🎉</p>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            <span style={{ color: 'var(--accent)' }}>Баяр хүргэе!</span> {firstName}
          </h1>
          <p className="mt-2 text-lg font-bold">Niigemdy-д тавтай морил!</p>
        </div>

        <div
          className="rounded-2xl p-5 text-sm leading-relaxed sm:text-base"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: '0 8px 30px rgba(0,0,0,0.08)' }}
        >
          <p className="font-semibold">Та ЭЕШ 800 оноо авах анхны алхмаа хийлээ.</p>
          <p className="mt-2" style={{ color: 'var(--muted)' }}>Өнөөдрийн хичээл зүтгэл маргаашийн том амжилтыг бүтээнэ.</p>
          <p className="mt-2 font-semibold" style={{ color: 'var(--accent)' }}>Амжилт хүсье!</p>
        </div>

        <button
          className="btn btn-primary w-full !py-3 !text-base"
          onClick={() => router.push('/dashboard')}
        >
          Миний аяллыг эхлүүлэх
        </button>
      </div>
    </div>
  );
}
