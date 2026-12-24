'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { topicName } from '@/config/site';
import { fmtTime } from '@/lib/format';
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
  if (!instant) return chosen === letter ? 'is-chosen' : '';
  if (!chosen) return '';
  if (letter === answer) return 'is-right';
  if (letter === chosen) return 'is-wrong';
  return 'is-dim';
}
function letterStyle({ instant, chosen, letter, answer }) {
  if (instant && chosen) {
    if (letter === answer) return 'chip chip-right';
    if (letter === chosen) return 'chip chip-wrong';
  } else if (!instant && chosen === letter) return 'chip chip-on-accent';
  return 'chip';
}

const QImage = ({ q }) =>
  q.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={q.image} alt={q.imageAlt || 'Асуултын зураг'} className="mx-auto max-h-64 w-full rounded-2xl border object-contain p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }} />
  ) : null;

const Explanation = ({ text }) =>
  text ? (
    <div className="inset-panel p-3.5 text-sm leading-relaxed">
      <p className="mb-1 text-xs font-extrabold" style={{ color: 'var(--accent)' }}>Тайлбар</p>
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
    if (!(instant && setKey)) { setReady(true); return; }
    fetch(`/api/progress?set=${encodeURIComponent(setKey)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { progress: {} }))
      .then((d) => {
        const saved = d.progress?.[setKey]?.done || {};
        const a = {};
        for (const q of questions) if (saved[q.id]) a[q.id] = saved[q.id].a;
        setAnswers(a);
        const first = questions.findIndex((q) => !a[q.id]);
        if (first === -1) setPhase('result');
        else setIdx(first);
        setReady(true);
      })
      .catch(() => setReady(true));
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
    if (instant && setKey) {
      fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setKey, questionId: q.id, answer: letter, ok: letter === q.answer }),
      }).catch(() => {});
    }
  }

  function finish() {
    setConfirming(false);
    setFilter('all');
    setPhase('result');
    // Exam results (score/total) are stored server-side, which recomputes
    // the score from its own DB answers and awards XP.
    if (mode === 'exam' && examId && !retry) {
      fetch('/api/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setId: examId, answers }),
      }).catch(() => {});
    }
  }

  function restart(onlyWrong) {
    const next = onlyWrong ? pool.filter((q) => answers[q.id] !== q.answer) : questions;
    if (!next.length) return;
    if (!onlyWrong && instant && setKey) {
      fetch(`/api/progress?set=${encodeURIComponent(setKey)}`, { method: 'DELETE' }).catch(() => {});
    }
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
          <Link href={backHref} aria-label="Буцах" className="round-btn text-lg">←</Link>
          <p className="truncate text-sm font-bold">{title}</p>
        </div>

        <section className="card p-6 text-center" style={{ background: 'var(--accent-soft)' }}>
          <p className="text-sm font-bold" style={{ color: 'var(--accent)' }}>{retry ? 'Давтлагын дүн' : 'Таны дүн'}</p>
          <p className="mt-1 text-6xl font-extrabold tracking-tight">{sum.correct}<span className="text-3xl" style={{ color: 'var(--accent)' }}>/{sum.total}</span></p>
          <p className="mt-1 text-sm font-semibold" style={{ color: 'var(--accent)' }}>{sum.pct}%{timerOn ? `, ${fmtTime(elapsed)} минут` : ''}</p>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed">{msg}</p>
        </section>

        <div className="grid grid-cols-3 gap-3 text-center text-sm">
          <div className="card p-3"><p className="text-2xl font-extrabold" style={{ color: '#0e9f6e' }}>{sum.correct}</p>Зөв</div>
          <div className="card p-3"><p className="text-2xl font-extrabold" style={{ color: '#e11d48' }}>{sum.wrong}</p>Буруу</div>
          <div className="card p-3"><p className="text-2xl font-extrabold" style={{ color: 'var(--muted)' }}>{sum.blank}</p>Хоосон</div>
        </div>

        {topics.length > 1 && (
          <section className="card space-y-3 p-4">
            <h2 className="text-sm font-extrabold">Сэдвээр</h2>
            {topics.map(([id, t]) => (
              <div key={id}>
                <div className="mb-1 flex justify-between text-xs font-semibold"><span>{topicName(id)}</span><span>{t.correct}/{t.total}</span></div>
                <Bar value={t.correct} max={t.total} tone="bar-ok" />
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
          <div className="flex rounded-full p-1 text-xs font-bold" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            {[['all', 'Бүгд'], ['wrong', `Буруу (${sum.wrong + sum.blank})`]].map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 ${filter === k ? 'segment-btn-on' : ''}`} style={filter !== k ? { color: 'var(--muted)' } : undefined}>{l}</button>
            ))}
          </div>
        </div>

        {list.length === 0 && <p className="card p-5 text-center text-sm" style={{ color: 'var(--muted)' }}>Буруу хариулт байхгүй байна. 🎉</p>}
        {list.map(({ q, i }) => {
          const a = answers[q.id];
          const ok = a === q.answer;
          const opt = (L) => q.options[LETTERS.indexOf(L)];
          return (
            <article key={q.id} className="card space-y-3 p-4">
              <div className="flex items-start gap-3">
                <span className={`chip mt-0.5 ${!a ? '' : ok ? 'chip-right' : 'chip-wrong'}`}>{i + 1}</span>
                <p className="text-sm font-semibold leading-relaxed">{q.text}</p>
              </div>
              <QImage q={q} />
              <div className="space-y-1 text-sm">
                <p style={{ color: !a ? 'var(--muted)' : ok ? '#0e9f6e' : '#e11d48' }}>
                  Таны хариулт: {a ? `${a}. ${opt(a)}` : 'хариулаагүй'}
                </p>
                {!ok && <p style={{ color: '#0e9f6e' }}>Зөв хариулт: {q.answer}. {opt(q.answer)}</p>}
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
        <Link href={backHref} aria-label="Гарах" className="round-btn text-lg">←</Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{title}</p>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>{retry ? 'Давтлага, ' : ''}{answered}/{sum.total} хариулсан</p>
        </div>
        <button
          onClick={() => setTimerOn((v) => !v)}
          aria-pressed={timerOn}
          className={`chip-timer ${timerOn ? (left !== null && left <= 60 ? 'chip-timer-low' : 'chip-timer-on') : ''}`}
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
              className={`num-chip ${i === idx ? 'num-chip-on' : answers[x.id] ? 'num-chip-done' : ''}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <section className="card space-y-4 p-5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span style={{ color: 'var(--accent)' }}>Асуулт {idx + 1}/{sum.total}</span>
          {q.topic && <span className="badge" style={{ color: 'var(--text)' }}>{topicName(q.topic)}</span>}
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
                className={`option-card text-sm font-medium leading-relaxed ${optionStyle(st)}`}
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${letterStyle(st)}`}>{letter}</span>
                <span className="pt-0.5">{text}</span>
              </button>
            );
          })}
        </div>

        {instant && chosen && (
          <div className="space-y-3">
            <p className="text-sm font-extrabold" style={{ color: chosen === q.answer ? '#0e9f6e' : '#e11d48' }}>
              {chosen === q.answer ? 'Зөв!' : `Буруу. Зөв хариулт: ${q.answer}`}
            </p>
            <Explanation text={q.explanation} />
          </div>
        )}
      </section>

      {confirming && (
        <div className="inset-panel p-4 text-sm">
          <p className="font-semibold">Хариулаагүй {sum.blank} асуулт үлдсэн байна. Дуусгах уу?</p>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-soft flex-1 !py-2" onClick={() => setConfirming(false)}>Үргэлжлүүлэх</button>
            <button className="btn btn-primary flex-1 !py-2" onClick={finish}>Дуусгах</button>
          </div>
        </div>
      )}

      <div className="sticky bottom-3 z-20 space-y-2 rounded-3xl border p-2 backdrop-blur" style={{ background: 'color-mix(in srgb, var(--surface) 92%, transparent)', borderColor: 'var(--border)' }}>
        <div className="flex gap-2">
          <button className="btn btn-soft flex-1" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>Өмнөх</button>
          {last ? (
            <button className="btn btn-primary flex-1" onClick={tryFinish}>Дүн харах</button>
          ) : (
            <button className="btn btn-primary flex-1" onClick={() => setIdx((i) => i + 1)}>Дараагийн</button>
          )}
        </div>
        {!last && (
          <button className="w-full py-1 text-center text-xs font-bold" style={{ color: 'var(--accent)' }} onClick={tryFinish}>Дуусгаад дүн харах</button>
        )}
      </div>
    </div>
  );
}
