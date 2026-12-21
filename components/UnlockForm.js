'use client';
import { useState } from 'react';
import Link from 'next/link';
import { PLANS, PAYMENT } from '@/config/access';
import { fmtPrice, fmtDate } from '@/lib/format';
import { useAccess, redeemCode, clearAccess } from '@/lib/storage';

const PAID = PLANS.filter((p) => p.price > 0);

export default function UnlockForm() {
  const { ready, active, planType, expiresAt } = useAccess();
  const [planId, setPlanId] = useState((PAID.find((p) => p.highlight) || PAID[0]).id);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const [copied, setCopied] = useState('');
  const plan = PAID.find((p) => p.id === planId);
  const current = PLANS.find((p) => p.id === planType);
  const note = `${PAYMENT.notePrefix}-${plan.id.toUpperCase()} 99112233`;

  const copy = async (label, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      /* clipboard blocked: user can select the text manually */
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const r = redeemCode(code);
    setMsg(r);
    if (r.ok) setCode('');
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold tracking-tight">Эрх нээх</h1>

      <section className={`rounded-3xl p-5 ${ready && active ? 'bg-emerald-100' : 'bg-violet-100'}`}>
        {ready && active ? (
          <>
            <p className="font-extrabold text-emerald-900">Эрх идэвхтэй байна</p>
            <p className="mt-1 text-sm text-emerald-900">{current?.name}, {fmtDate(expiresAt)} хүртэл.</p>
            <div className="mt-3 flex gap-2">
              <Link href="/exams" className="btn btn-primary flex-1">Тест өгөх</Link>
              <Link href="/practice" className="btn btn-soft flex-1">Дасгал хийх</Link>
            </div>
          </>
        ) : (
          <>
            <p className="font-extrabold text-violet-900">{planType ? 'Эрхийн хугацаа дууссан' : 'Одоогоор үнэгүй хэсэг нээлттэй'}</p>
            <p className="mt-1 text-sm text-violet-900">Доорх 3 алхмаар эрхээ нээгээрэй. Эрх зөвхөн энэ төхөөрөмж дээр хадгалагдана.</p>
          </>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-extrabold">1. Багцаа сонгох</h2>
        <div className="grid gap-2">
          {PAID.map((p) => (
            <label key={p.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3.5 ${planId === p.id ? 'border-violet-500 bg-violet-50' : 'border-violet-100'}`}>
              <input type="radio" name="plan" className="accent-violet-600" checked={planId === p.id} onChange={() => setPlanId(p.id)} />
              <span className="flex-1">
                <span className="font-bold">{p.name}</span>
                {p.badge && <span className="ml-2 rounded-full bg-pink-100 px-2 py-0.5 text-[11px] font-bold text-pink-900">{p.badge}</span>}
              </span>
              <span className="font-extrabold">{fmtPrice(p.price)}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-extrabold">2. Шилжүүлэг хийж, баримтаа илгээх</h2>
        <dl className="space-y-2 text-sm">
          <Row k="Банк" v={PAYMENT.bank} />
          <Row k="Дансны дугаар" v={PAYMENT.account} onCopy={() => copy('acc', PAYMENT.account.replace(/\s/g, ''))} copied={copied === 'acc'} />
          <Row k="Хүлээн авагч" v={PAYMENT.holder} />
          <Row k="Дүн" v={fmtPrice(plan.price)} />
          <Row k="Гүйлгээний утга" v={note} onCopy={() => copy('note', note)} copied={copied === 'note'} />
        </dl>
        <p className="rounded-2xl bg-violet-50 p-3.5 text-sm leading-relaxed">
          Гүйлгээний утга дээр өөрийн утасны дугаарыг бичнэ үү. Шилжүүлсний дараа гүйлгээний баримтаа {PAYMENT.contactLabel} руу илгээвэл {PAYMENT.responseTime} код илгээнэ.
        </p>
        <a href={PAYMENT.contactUrl} target="_blank" rel="noreferrer" className="btn btn-soft w-full">Баримт илгээх ({PAYMENT.contactLabel})</a>
      </section>

      <form onSubmit={submit} className="card space-y-3 p-5">
        <h2 className="font-extrabold">3. Код оруулах</h2>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Жишээ: DEMO-3M"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-2xl border-2 border-violet-100 bg-white px-4 py-3 text-base font-bold uppercase tracking-wide outline-none focus:border-violet-500"
        />
        <button className="btn btn-primary w-full" type="submit">Идэвхжүүлэх</button>
        {msg && (
          <p className={`rounded-2xl p-3.5 text-sm font-semibold ${msg.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
            {msg.ok
              ? msg.already
                ? `Энэ код энэ төхөөрөмж дээр идэвхтэй байна (${fmtDate(msg.expiresAt)} хүртэл).`
                : `Амжилттай! «${msg.plan.name}» эрх ${fmtDate(msg.expiresAt)} хүртэл нээгдлээ.`
              : msg.error}
          </p>
        )}
      </form>

      {ready && planType && (
        <button className="w-full py-2 text-center text-xs font-bold text-slate-500" onClick={() => { clearAccess(); setMsg(null); }}>
          Энэ төхөөрөмжөөс эрхийг устгах
        </button>
      )}
    </div>
  );
}

function Row({ k, v, onCopy, copied }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500">{k}</dt>
      <dd className="flex items-center gap-2 text-right font-bold">
        {v}
        {onCopy && (
          <button type="button" onClick={onCopy} className="rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-bold text-violet-800">
            {copied ? 'Хуулсан' : 'Хуулах'}
          </button>
        )}
      </dd>
    </div>
  );
}
