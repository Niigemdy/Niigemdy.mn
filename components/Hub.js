'use client';
import { useState } from 'react';
import Link from 'next/link';
import { LEVELS, topicName } from '@/config/site';
import { useAccess, useProgress, useExamResults, resetSet } from '@/lib/storage';
import { Bar } from '@/components/ui';

export default function Hub({ exams, topics, initialTab = 'test' }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold tracking-tight">Бэлтгэлийн төв</h1>
      <div role="tablist" className="grid grid-cols-2 rounded-2xl bg-violet-100 p-1">
        {[['test', 'Тест'], ['practice', 'Дасгал']].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-xl py-2.5 text-sm font-bold transition ${tab === k ? 'bg-white text-violet-800' : 'text-violet-600'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'test' ? <TestTab exams={exams} topics={topics} /> : <PracticeTab topics={topics} />}
    </div>
  );
}

/* ── Тест ──────────────────────────────────────────────── */
function PillRow({ label, value, onChange, options }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold text-slate-500">{label}</p>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar">
        {[{ value: 'all', label: 'Бүгд' }, ...options].map((o) => (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${value === o.value ? 'bg-violet-600 text-white' : 'border border-violet-100 bg-white text-violet-800'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function TestTab({ exams, topics }) {
  const { active } = useAccess();
  const results = useExamResults();
  const [year, setYear] = useState('all');
  const [variant, setVariant] = useState('all');
  const [topic, setTopic] = useState('all');

  const years = [...new Set(exams.map((e) => e.year))];
  const variants = [...new Set(exams.map((e) => e.variant))].sort();
  const usedTopics = topics.filter((t) => exams.some((e) => e.topics.includes(t.id)));
  const shown = exams.filter(
    (e) => (year === 'all' || e.year === year) && (variant === 'all' || e.variant === variant) && (topic === 'all' || e.topics.includes(topic))
  );

  return (
    <div className="space-y-4">
      <PillRow label="Он" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: String(y) }))} />
      <PillRow label="Хувилбар" value={variant} onChange={setVariant} options={variants.map((v) => ({ value: v, label: v }))} />
      <PillRow label="Сэдэв" value={topic} onChange={setTopic} options={usedTopics.map((t) => ({ value: t.id, label: t.name }))} />

      <div className="space-y-3 pt-1">
        {shown.length === 0 && (
          <p className="card p-6 text-center text-sm text-slate-600">Шүүлтүүрт тохирох сорил олдсонгүй. Шүүлтүүрээ «Бүгд» болгоод үзнэ үү.</p>
        )}
        {shown.map((e) => {
          const locked = !e.free && !active;
          const res = results[e.id];
          return (
            <Link
              key={e.id}
              href={locked ? '/unlock' : `/exam/${e.id}`}
              className="card flex items-center gap-4 p-4 transition active:scale-[.99]"
            >
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-pink-100 text-center leading-none">
                <div>
                  <p className="text-2xl font-extrabold text-pink-900">{e.variant}</p>
                  <p className="mt-1 text-[11px] font-bold text-pink-800">{e.year}</p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold leading-snug">{e.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {e.count} асуулт{e.durationMinutes ? `, ${e.durationMinutes} минут` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {e.topics.slice(0, 3).map((t) => (
                    <span key={t} className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">{topicName(t)}</span>
                  ))}
                  {e.topics.length > 3 && <span className="text-[11px] font-semibold text-slate-500">+{e.topics.length - 3}</span>}
                </div>
              </div>
              <div className="shrink-0 text-right text-xs font-bold">
                {locked ? <span className="text-lg">🔒</span> : res ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">{res.score}/{res.total}</span> : e.free ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">Үнэгүй</span> : null}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ── Дасгал ────────────────────────────────────────────── */
function PracticeTab({ topics }) {
  const { active } = useAccess();
  const progress = useProgress();
  const [topicId, setTopicId] = useState((topics.find((t) => t.available) || topics[0])?.id);
  const [open, setOpen] = useState('EASY');
  const topic = topics.find((t) => t.id === topicId);

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar" role="tablist" aria-label="Сэдэв">
        {topics.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === topicId}
            onClick={() => setTopicId(t.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${t.id === topicId ? 'bg-violet-600 text-white' : 'border border-violet-100 bg-white text-violet-800'}`}
          >
            <span>{t.emoji}</span>
            {t.name}
            {!t.available && <span className="text-[10px] font-medium opacity-70">удахгүй</span>}
          </button>
        ))}
      </div>

      {topic && !topic.available && (
        <div className="card p-6 text-center text-sm leading-relaxed text-slate-600">
          «{topic.name}» сэдвийн дасгал удахгүй нэмэгдэнэ.<br />Одоогоор бусад сэдвээс сонгоно уу.
        </div>
      )}

      {topic?.available &&
        LEVELS.map((level) => {
          const meta = topic.levels.find((l) => l.key === level.key);
          return (
            <LevelCard
              key={level.key}
              topic={topic}
              level={level}
              meta={meta}
              open={open === level.key}
              onToggle={() => setOpen(open === level.key ? null : level.key)}
              unlocked={active}
              done={progress[`${topic.id}/${level.key}`]?.done || {}}
            />
          );
        })}
    </div>
  );
}

function LevelCard({ topic, level, meta, open, onToggle, unlocked, done }) {
  const total = meta.count;
  const completed = meta.ids.filter((id) => done[id]).length;
  const correct = meta.ids.filter((id) => done[id]?.ok).length;
  const locked = !meta.free && !unlocked;
  const key = `${topic.id}/${level.key}`;
  const href = `/practice/${topic.id}/${level.key.toLowerCase()}`;

  return (
    <div className="card overflow-hidden">
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 pt-4 text-left">
        <span className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${level.badge}`}>{level.key}</span>
        <span className="flex-1 font-bold">{level.label}</span>
        {locked && <span aria-label="Түгжээтэй">🔒</span>}
        {!locked && meta.free && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">Үнэгүй</span>}
        <span className="text-sm font-extrabold text-violet-700">{completed}/{total}</span>
        <span className={`text-violet-500 transition-transform ${open ? 'rotate-180' : ''}`}>⌄</span>
      </button>
      <div className="px-4 pb-4 pt-3">
        <Bar value={completed} max={total} tone={level.bar} />
      </div>

      {open && (
        <div className="space-y-3 border-t border-violet-100 bg-violet-50/60 p-4 text-sm">
          <p className="leading-relaxed text-slate-600">{level.hint}</p>
          {total === 0 ? (
            <p className="font-semibold text-slate-500">Энэ түвшний асуулт удахгүй нэмэгдэнэ.</p>
          ) : (
            <>
              <p className="font-semibold">
                {total} асуулт{completed > 0 ? `, зөв ${correct}, буруу ${completed - correct}` : ''}
              </p>
              {locked ? (
                <Link href="/unlock" className="btn btn-primary w-full">🔒 Эрх нээх</Link>
              ) : (
                <div className="flex gap-2">
                  <Link href={href} className="btn btn-primary flex-1">
                    {completed === 0 ? 'Эхлэх' : completed >= total ? 'Дүн харах' : 'Үргэлжлүүлэх'}
                  </Link>
                  {completed > 0 && (
                    <button className="btn btn-soft" onClick={() => resetSet(key)}>Шинээр эхлэх</button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
