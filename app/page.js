import Link from 'next/link';
import HeroSample from '@/components/HeroSample';
import { PLANS } from '@/config/access';
import { SITE, SLOGAN } from '@/config/site';
import { fmtPrice } from '@/lib/format';
import { getAllExams } from '@/lib/content';

const WHAT = [
  { icon: '📝', title: 'Тест', text: 'Өмнөх жилүүдийн ЭЕШ-ийн хувилбарыг цагтай нь өгч, дүнгээ сэдвээр нь харна.' },
  { icon: '🎯', title: 'Дасгал', text: 'Сэдэв бүрийг Хялбар, Дунд, Хэцүү түвшнээр давтаж, ахицаа хянана.' },
  { icon: '💡', title: 'Тайлбар', text: 'Асуулт бүрийн хариулт яагаад зөв болохыг тайлбарласан байна.' },
];

export default function Landing() {
  const free = getAllExams().find((e) => e.free);
  const sampleHref = free ? `/exam/${free.id}` : '/exams';
  const sampleQuestion = free?.questions?.find((q) => !q.image) || null;

  return (
    <div className="space-y-12">
      {/* Hero — follows the selected theme palette */}
      <section
        className="space-y-5 rounded-[2rem] p-5 sm:p-8"
        style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
      >
        <div className="space-y-3">
          <p
            className="inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
          >
            {SITE.name} — Нийгмийн ухаан
          </p>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Нийгмийн ухааны ЭЕШ-д утсаараа бэлдээрэй
          </h1>
          <p className="max-w-md text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
            {SLOGAN}
          </p>
          <p className="max-w-md text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            Өмнөх жилүүдийн хувилбар, сэдэв сэдвээрх дасгал. Асуулт бүр тайлбартай.
          </p>
        </div>
        <HeroSample question={sampleQuestion} examHref={sampleHref} />
        <div className="flex flex-wrap gap-3">
          <Link href={sampleHref} className="btn btn-primary">Үнэгүй сорил өгөх</Link>
          <Link href="/practice" className="btn btn-soft">Дасгал үзэх</Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {WHAT.map((w) => (
          <div key={w.title} className="card space-y-1 p-5">
            <p className="text-2xl">{w.icon}</p>
            <h2 className="mt-2 font-extrabold">{w.title}</h2>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{w.text}</p>
          </div>
        ))}
      </section>

      <section id="pricing" className="space-y-5">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Багц сонгох</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Эхлээд үнэгүй сорилоор туршаад, дараа нь өөрт тохирохыг сонгоорой.
          </p>
        </div>
        <div className="grid gap-5 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          {PLANS.map((p) => (
            <div
              key={p.id}
              className={`card relative flex flex-col gap-4 p-5 ${p.highlight ? 'border-2' : ''}`}
              style={p.highlight ? { borderColor: 'var(--accent)' } : undefined}
            >
              {p.badge && (
                <span
                  className="absolute -top-3 left-5 rounded-full px-3 py-1 text-xs font-extrabold"
                  style={{
                    background: p.highlight ? 'var(--accent)' : 'var(--accent-soft)',
                    color: p.highlight ? 'var(--accent-contrast)' : 'var(--text)',
                  }}
                >
                  {p.badge}
                </span>
              )}
              <div>
                <p className="font-bold" style={{ color: 'var(--accent)' }}>{p.name}</p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight">{fmtPrice(p.price)}</p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>{p.period}</p>
              </div>
              <ul className="flex-1 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 leading-relaxed">
                    {!f.startsWith('✨') && <span className="font-bold" style={{ color: 'var(--accent)' }}>✓</span>}
                    <span className={f.startsWith('✨') ? 'font-semibold' : ''}>{f}</span>
                  </li>
                ))}
              </ul>
              <Link href={p.id === 'free' ? sampleHref : '/unlock'} className={`btn ${p.highlight ? 'btn-primary' : 'btn-soft'}`}>
                {p.cta}
              </Link>
            </div>
          ))}
        </div>
        <p className="text-center text-sm" style={{ color: 'var(--muted)' }}>
          Код аваад дууссан уу?{' '}
          <Link href="/unlock" className="font-bold underline" style={{ color: 'var(--accent)' }}>
            Эрхээ идэвхжүүлэх
          </Link>
        </p>
      </section>
    </div>
  );
}
