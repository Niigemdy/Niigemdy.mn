'use client';
import { useState } from 'react';
import Link from 'next/link';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

// One real question from the free exam, playable right in the hero.
export default function HeroSample({ question, examHref }) {
  const [chosen, setChosen] = useState(null);
  if (!question) return null;
  return (
    <div className="rounded-3xl border border-violet-100 bg-white p-5 text-left">
      <p className="text-xs font-bold text-violet-700">Жишээ асуулт, туршиж үзээрэй</p>
      <p className="mt-2 text-base font-bold leading-relaxed">{question.text}</p>
      <div className="mt-4 space-y-2">
        {question.options.map((text, i) => {
          const L = LETTERS[i];
          const state = !chosen ? 'idle' : L === question.answer ? 'right' : L === chosen ? 'wrong' : 'dim';
          const cls = {
            idle: 'border-violet-100 hover:border-violet-300',
            right: 'border-emerald-400 bg-emerald-50',
            wrong: 'border-rose-400 bg-rose-50',
            dim: 'border-violet-100 opacity-60',
          }[state];
          return (
            <button key={L} disabled={!!chosen} onClick={() => setChosen(L)} className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left text-sm font-medium transition ${cls}`}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-extrabold text-violet-800">{L}</span>
              {text}
            </button>
          );
        })}
      </div>
      {chosen && (
        <div className="mt-4 space-y-3">
          <p className={`text-sm font-extrabold ${chosen === question.answer ? 'text-emerald-700' : 'text-rose-700'}`}>
            {chosen === question.answer ? 'Зөв!' : `Буруу. Зөв хариулт: ${question.answer}`}
          </p>
          <p className="rounded-2xl bg-violet-50 p-3.5 text-sm leading-relaxed">{question.explanation}</p>
          <Link href={examHref} className="btn btn-primary w-full">Бүтэн үнэгүй сорилыг өгөх</Link>
        </div>
      )}
    </div>
  );
}
