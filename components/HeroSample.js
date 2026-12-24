'use client';
import { useState } from 'react';
import Link from 'next/link';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

// One real question from the free exam, playable right in the hero.
export default function HeroSample({ question, examHref }) {
  const [chosen, setChosen] = useState(null);
  if (!question) return null;
  return (
    <div className="card p-5 text-left">
      <p className="text-xs font-bold" style={{ color: 'var(--accent)' }}>Жишээ асуулт, туршиж үзээрэй</p>
      <p className="mt-2 text-base font-bold leading-relaxed">{question.text}</p>
      <div className="mt-4 space-y-2">
        {question.options.map((text, i) => {
          const L = LETTERS[i];
          const state = !chosen ? '' : L === question.answer ? 'is-right' : L === chosen ? 'is-wrong' : 'is-dim';
          return (
            <button key={L} disabled={!!chosen} onClick={() => setChosen(L)} className={`option-card items-center text-sm font-medium ${state}`}>
              <span className={`chip ${state === 'is-right' ? 'chip-right' : state === 'is-wrong' ? 'chip-wrong' : ''}`}>{L}</span>
              {text}
            </button>
          );
        })}
      </div>
      {chosen && (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-extrabold" style={{ color: chosen === question.answer ? '#0e9f6e' : '#e11d48' }}>
            {chosen === question.answer ? 'Зөв!' : `Буруу. Зөв хариулт: ${question.answer}`}
          </p>
          <p className="inset-panel p-3.5 text-sm leading-relaxed">{question.explanation}</p>
          <Link href={examHref} className="btn btn-primary w-full">Бүтэн үнэгүй сорилыг өгөх</Link>
        </div>
      )}
    </div>
  );
}
