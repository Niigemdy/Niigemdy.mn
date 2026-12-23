'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { topicName } from '@/config/site';
import { fmtTime } from '@/lib/format';
import { getSetAnswers, markAnswered, resetSet, saveExamResult } from '@/lib/storage';
import { Bar, Skeleton } from '@/components/ui';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

function summarize(pool, answers) {
  let correct = 0, wrong = 0, blank = 0;
  const byTopic = {};
  for (const q of pool) {
    const a = answers[q.id];
    const ok = a === q.answer;
    if (!a) blank++;
    else if (ok) correct++;
    else wrong++;
    if (q.topic) {
      const t = (byTopic[q.topic] = byTopic[q.topic] || { correct: 0, total: 0 });
      t.total++;
      if (ok) t.correct++;
    }
  }
  const total = pool.length;
  return { correct, wrong, blank, total, pct: total ? Math.round((correct / total) * 100) : 0, byTopic };
}

function optionStyle({ instant, chosen, letter, answer }) {
  if (!instant) return chosen === letter ? 'border-violet-500 bg-violet-50' : 'border-violet-100 bg-white hover:border-violet-300';
  if (!chosen) return 'border-violet-100 bg-white hover:border-violet-300';
  if (letter === answer) return 'border-emerald-400 bg-emerald-50';
  if (letter === chosen) return 'border-rose-400 bg-rose-50';
  return 'border-violet-100 bg-white opacity-60';
}
function letterStyle({ instant, chosen, letter, answer }) {
  if (instant && chosen) {
    if (letter === answer) return 'bg-emerald-500 text-white';
    if (letter === chosen) return 'bg-rose-500 text-white';
  } else if (!instant && chosen === letter) return 'bg-violet-600 text-white';
  return 'bg-violet-100 text-violet-800';
}

const QImage = ({ q }) =>
  q.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={q.image} alt={q.imageAlt || 'Асуултын зураг'} className="mx-auto max-h-64 w-full rounded-2xl border border-violet-100 bg-white object-contain p-2" />
  ) : null;

const Explanation = ({ text }) =>
  text ? (
    <div className="rounded-2xl bg-violet-50 p-3.5 text-sm leading-relaxed">
      <p className="mb-1 text-xs font-extrabold text-violet-700">Тайлбар</p>
      {text}
    </div>
  ) : null;

/**
 * mode "exam"  → answers are revealed only on the result screen.
 * mode "drill" → instant right/wrong + explanation; progress saved per question.
 */
export default function Quiz({ title, backHref, questions, mode = 'exam', examId, setKey, timeLimitSec = null }) {
  const instant = mode === 'drill';
  const [pool, setPool] = useState(questions);
  const [answers, setAnswers] = useState({});
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState('quiz');
  const [ready, setReady] = useState(!(instant && setKey));
  const [timerOn, setTimerOn] = useState(!!timeLimitSec);
  const [elapsed, setElapsed] = useState(0);
  const [retry, setRetry] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [filter, setFilter] = useState('all');

  const limit = retry ? null : timeLimitSec;

  // Resume a saved drill: restore answers, jump to the first unanswered question.
  useEffect(() => {
    if (!(instant && setKey)) return;
    const saved = getSetAnswers(setKey);
    const a = {};
    for (const q of questions) if (saved[q.id]) a[q.id] = saved[q.id].a;
    setAnswers(a);
    const first = questions.findIndex((q) => !a[q.id]);
    if (first === -1) setPhase('result');
    else setIdx(first);
    setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!timerOn || phase !== 'quiz' || !ready) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [timerOn, phase, ready]);

  useEffect(() => {
    if (limit && timerOn && phase === 'quiz' && elapsed >= limit) finish();
  }, [elapsed]); // eslint-disable-line react-hooks/exhaustive-deps

  const sum = useMemo(() => summarize(pool, answers), [pool, answers]);
  const answered = sum.total - sum.blank;

  function choose(letter) {
    const q = pool[idx];
    if (instant && answers[q.id]) return;
    setAnswers((p) => ({ ...p, [q.id]: letter }));
    if (instant && setKey) markAnswered(setKey, q.id, letter, letter === q.answer);
  }

  function finish() {
    setConfirming(false);
    setFilter('all');
    setPhase('result');
    if (mode === 'exam' && examId && !retry) saveExamResult(examId, { score: sum.correct, total: sum.total });
  }

  function restart(onlyWrong) {
    const next = onlyWrong ? pool.filter((q) => answers[q.id] !== q.answer) : questions;
    if (!next.length) return;
    if (!onlyWrong && instant && setKey) resetSet(setKey);
    setPool(next);
    setAnswers({});
    setIdx(0);
    setElapsed(0);
    setRetry(!!onlyWrong);
    setConfirming(false);
    setPhase('quiz');
    window.scrollTo({ top: 0 });
  }

  const tryFinish = () => (sum.blank > 0 && !confirming ? setConfirming(true) : finish());

  if (!ready) return <Skeleton />;

  /* ── Result screen ───────────────────────────────────── */
  if (phase === 'result') {
    const msg = sum.pct >= 85 ? 'Маш сайн дүн!' : sum.pct >= 60 ? 'Сайн байна, цааш үргэлжлүүлье.' : 'Буруу хариулсан асуултуудаа тайлбартай нь дахин харцгаая.';
    const list = pool.map((q, i) => ({ q, i })).filter(({ q }) => filter === 'all' || answers[q.id] !== q.answer);
    const topics = Object.entries(sum.byTopic);
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Link href={backHref} aria-label="Буцах" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-violet-100 bg-white text-lg">←</Link>
          <p className="truncate text-sm font-bold">{title}</p>
        </div>

        <section className="rounded-3xl bg-violet-200/70 p-6 text-center">
          <p className="text-sm font-bold text-violet-800">{retry ? 'Давтлагын дүн' : 'Таны дүн'}</p>
          <p className="mt-1 text-6xl font-extrabold tracking-tight">{sum.correct}<span className="text-3xl text-violet-700">/{sum.total}</span></p>
          <p className="mt-1 text-sm font-semibold text-violet-800">{sum.pct}%{timerOn ? `, ${fmtTime(elapsed)} минут` : ''}</p>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed">{msg}</p>
        </section>

        <div className="grid grid-cols-3 gap-3 text-center text-sm">
          <div className="rounded-2xl bg-emerald-100 p-3"><p className="text-2xl font-extrabold text-emerald-800">{sum.correct}</p>Зөв</div>
          <div className="rounded-2xl bg-rose-100 p-3"><p className="text-2xl font-extrabold text-rose-800">{sum.wrong}</p>Буруу</div>
          <div className="rounded-2xl bg-slate-100 p-3"><p className="text-2xl font-extrabold text-slate-700">{sum.blank}</p>Хоосон</div>
        </div>

        {topics.length > 1 && (
          <section className="card space-y-3 p-4">
            <h2 className="text-sm font-extrabold">Сэдвээр</h2>
            {topics.map(([id, t]) => (
              <div key={id}>
                <div className="mb-1 flex justify-between text-xs font-semibold"><span>{topicName(id)}</span><span>{t.correct}/{t.total}</span></div>
                <Bar value={t.correct} max={t.total} tone="bg-emerald-400" />
              </div>
            ))}
          </section>
        )}

        <div className="grid gap-3">
          <button className="btn btn-primary" onClick={() => restart(false)}>Дахин өгөх</button>
          {sum.wrong + sum.blank > 0 && (
            <button className="btn btn-soft" onClick={() => restart(true)}>Буруу хариулсныг дахин өгөх ({sum.wrong + sum.blank})</button>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <h2 className="text-base font-extrabold">Хариулт ба тайлбар</h2>
          <div className="flex rounded-full bg-violet-100 p-1 text-xs font-bold">
            {[['all', 'Бүгд'], ['wrong', `Буруу (${sum.wrong + sum.blank})`]].map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 ${filter === k ? 'bg-white text-violet-800' : 'text-violet-600'}`}>{l}</button>
            ))}
          </div>
        </div>

        {list.length === 0 && <p className="card p-5 text-center text-sm text-slate-600">Буруу хариулт байхгүй байна. 🎉</p>}
        {list.map(({ q, i }) => {
          const a = answers[q.id];
          const ok = a === q.answer;
          const opt = (L) => q.options[LETTERS.indexOf(L)];
          return (
            <article key={q.id} className="card space-y-3 p-4">
              <div className="flex items-start gap-3">
                <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${!a ? 'bg-slate-100 text-slate-600' : ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{i + 1}</span>
                <p className="text-sm font-semibold leading-relaxed">{q.text}</p>
              </div>
              <QImage q={q} />
              <div className="space-y-1 text-sm">
                <p className={ok ? 'text-emerald-700' : a ? 'text-rose-700' : 'text-slate-500'}>
                  Таны хариулт: {a ? `${a}. ${opt(a)}` : 'хариулаагүй'}
                </p>
                {!ok && <p className="text-emerald-700">Зөв хариулт: {q.answer}. {opt(q.answer)}</p>}
              </div>
              <Explanation text={q.explanation} />
            </article>
          );
        })}
      </div>
    );
  }

  /* ── Question screen ─────────────────────────────────── */
  const q = pool[idx];
  const chosen = answers[q.id];
  const left = limit ? Math.max(limit - elapsed, 0) : null;
  const last = idx === pool.length - 1;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link href={backHref} aria-label="Гарах" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-violet-100 bg-white text-lg">←</Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{title}</p>
          <p className="text-xs text-slate-500">{retry ? 'Давтлага, ' : ''}{answered}/{sum.total} хариулсан</p>
        </div>
        <button
          onClick={() => setTimerOn((v) => !v)}
          aria-pressed={timerOn}
          className={`rounded-full px-3.5 py-2 text-xs font-bold ${timerOn ? (left !== null && left <= 60 ? 'bg-rose-500 text-white' : 'bg-violet-600 text-white') : 'border border-violet-100 bg-white text-violet-700'}`}
        >
          ⏱ {timerOn ? fmtTime(left !== null ? left : elapsed) : 'Цаг'}
        </button>
      </div>

      <Bar value={answered} max={sum.total} />

      {!instant && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar" aria-label="Асуултууд">
          {pool.map((x, i) => (
            <button
              key={x.id}
              onClick={() => { setIdx(i); setConfirming(false); }}
              aria-current={i === idx}
              className={`h-9 w-9 shrink-0 rounded-xl text-xs font-bold ${i === idx ? 'bg-violet-600 text-white' : answers[x.id] ? 'bg-violet-200 text-violet-900' : 'border border-violet-100 bg-white text-slate-500'}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <section className="card space-y-4 p-5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-violet-700">Асуулт {idx + 1}/{sum.total}</span>
          {q.topic && <span className="rounded-full bg-violet-100 px-2.5 py-1 text-violet-800">{topicName(q.topic)}</span>}
        </div>
        <p className="whitespace-pre-line text-base font-bold leading-relaxed">{q.text}</p>
        <QImage q={q} />
        <div className="space-y-2.5" role="group" aria-label="Хариултууд">
          {q.options.map((text, i) => {
            const letter = LETTERS[i];
            const st = { instant, chosen, letter, answer: q.answer };
            return (
              <button
                key={letter}
                onClick={() => choose(letter)}
                disabled={instant && !!chosen}
                className={`flex w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-left text-sm font-medium leading-relaxed transition ${optionStyle(st)}`}
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${letterStyle(st)}`}>{letter}</span>
                <span className="pt-0.5">{text}</span>
              </button>
            );
          })}
        </div>

        {instant && chosen && (
          <div className="space-y-3">
            <p className={`text-sm font-extrabold ${chosen === q.answer ? 'text-emerald-700' : 'text-rose-700'}`}>
              {chosen === q.answer ? 'Зөв!' : `Буруу. Зөв хариулт: ${q.answer}`}
            </p>
            <Explanation text={q.explanation} />
          </div>
        )}
      </section>

      {confirming && (
        <div className="rounded-2xl bg-amber-100 p-4 text-sm">
          <p className="font-semibold">Хариулаагүй {sum.blank} асуулт үлдсэн байна. Дуусгах уу?</p>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-soft flex-1 !py-2" onClick={() => setConfirming(false)}>Үргэлжлүүлэх</button>
            <button className="btn btn-primary flex-1 !py-2" onClick={finish}>Дуусгах</button>
          </div>
        </div>
      )}

      <div className="sticky bottom-3 z-20 space-y-2 rounded-3xl border border-violet-100 bg-white/90 p-2 backdrop-blur">
        <div className="flex gap-2">
          <button className="btn btn-soft flex-1" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>Өмнөх</button>
          {last ? (
            <button className="btn btn-primary flex-1" onClick={tryFinish}>Дүн харах</button>
          ) : (
            <button className="btn btn-primary flex-1" onClick={() => setIdx((i) => i + 1)}>Дараагийн</button>
          )}
        </div>
        {!last && (
          <button className="w-full py-1 text-center text-xs font-bold text-violet-700" onClick={tryFinish}>Дуусгаад дүн харах</button>
        )}
      </div>
    </div>
  );
}
