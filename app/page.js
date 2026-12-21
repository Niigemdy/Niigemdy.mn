import Link from 'next/link';
import HeroSample from '@/components/HeroSample';
import { PLANS } from '@/config/access';
import { fmtPrice } from '@/lib/format';
import { getAllExams } from '@/lib/content';

const WHAT = [
  { icon: '📝', title: 'Тест', text: 'Өмнөх жилүүдийн ЭЕШ-ийн хувилбарыг цагтай нь өгч, дүнгээ сэдвээр нь харна.', tone: 'bg-pink-100' },
  { icon: '🎯', title: 'Дасгал', text: 'Сэдэв бүрийг Хялбар, Дунд, Хэцүү түвшнээр давтаж, ахицаа хянана.', tone: 'bg-emerald-100' },
  { icon: '💡', title: 'Тайлбар', text: 'Асуулт бүрийн хариулт яагаад зөв болохыг тайлбарласан байна.', tone: 'bg-amber-100' },
];

export default function Landing() {
  const free = getAllExams().find((e) => e.free);
  const sampleHref = free ? `/exam/${free.id}` : '/exams';
  const sampleQuestion = free?.questions?.find((q) => !q.image) || null;

  return (
    <div className="space-y-12">
      <section className="space-y-5 rounded-[2rem] bg-violet-100 p-5 sm:p-8">
        <div className="space-y-3">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Нийгмийн ухааны ЭЕШ-д утсаараа бэлдээрэй</h1>
          <p className="max-w-md text-base leading-relaxed text-violet-950/80">
            Өмнөх жилүүдийн хувилбар, сэдэв сэдвээрх дасгал. Асуулт бүр тайлбартай.
          </p>
        </div>
        <HeroSample question={sampleQuestion} examHref={sampleHref} />
        <div className="flex flex-wrap gap-3">
          <Link href={sampleHref} className="btn btn-primary">Үнэгүй сорил өгөх</Link>
          <Link href="/practice" className="btn bg-white text-violet-800 hover:bg-violet-50">Дасгал үзэх</Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {WHAT.map((w) => (
          <div key={w.title} className={`rounded-3xl p-5 ${w.tone}`}>
            <p className="text-2xl">{w.icon}</p>
            <h2 className="mt-2 font-extrabold">{w.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">{w.text}</p>
          </div>
        ))}
      </section>

      <section id="pricing" className="space-y-5">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Багц сонгох</h2>
          <p className="mt-1 text-sm text-slate-600">Эхлээд үнэгүй сорилоор туршаад, дараа нь өөрт тохирохыг сонгоорой.</p>
        </div>
        <div className="grid gap-5 pt-2 sm:grid-cols-2">
          {PLANS.map((p) => (
            <div key={p.id} className={`card relative flex flex-col gap-4 p-5 ${p.highlight ? 'border-2 border-violet-400' : ''}`}>
              {p.badge && (
                <span className={`absolute -top-3 left-5 rounded-full px-3 py-1 text-xs font-extrabold ${p.highlight ? 'bg-violet-600 text-white' : 'bg-pink-200 text-pink-950'}`}>
                  {p.badge}
                </span>
              )}
              <div>
                <p className="font-bold text-violet-700">{p.name}</p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight">{fmtPrice(p.price)}</p>
                <p className="mt-0.5 text-xs text-slate-500">{p.period}</p>
              </div>
              <ul className="flex-1 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 leading-relaxed">
                    {!f.startsWith('✨') && <span className="font-bold text-emerald-600">✓</span>}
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
        <p className="text-center text-sm text-slate-600">
          Код аваад дууссан уу? <Link href="/unlock" className="font-bold text-violet-700 underline">Эрхээ идэвхжүүлэх</Link>
        </p>
      </section>
    </div>
  );
}
