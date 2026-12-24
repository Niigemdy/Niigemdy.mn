'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LEVELS, topicName } from '@/config/site';
import { useAuth } from '@/lib/auth-client';
import { Bar } from '@/components/ui';

export default function Hub({ exams, topics, initialTab = 'test' }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold tracking-tight">Бэлтгэлийн төв</h1>
      <div role="tablist" className="grid grid-cols-2 rounded-2xl p-1 segment">
        {[['test', 'Тест'], ['practice', 'Дасгал']].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-xl py-2.5 text-sm font-bold transition ${tab === k ? 'segment-btn-on' : ''}`}
            style={tab !== k ? { color: 'var(--muted)' } : undefined}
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
      <p className="mb-1.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>{label}</p>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar">
        {[{ value: 'all', label: 'Бүгд' }, ...options].map((o) => (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className={`pill ${value === o.value ? 'pill-on' : ''}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function TestTab({ exams, topics }) {
  const { membership } = useAuth();
  const active = membership?.premium || false;
  const [results, setResults] = useState({});
  useEffect(() => {
    fetch('/api/results', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        const map = {};
        for (const r of d.results || []) if (!map[r.set_id] || r.created_at > map[r.set_id].created_at) map[r.set_id] = r;
        setResults(map);
      })
      .catch(() => {});
  }, []);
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
          <p className="card p-6 text-center text-sm" style={{ color: 'var(--muted)' }}>Шүүлтүүрт тохирох сорил олдсонгүй. Шүүлтүүрээ «Бүгд» болгоод үзнэ үү.</p>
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
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-center leading-none" style={{ background: 'var(--accent-soft)', border: '1px solid var(--border)' }}>
                <div>
                  <p className="text-2xl font-extrabold" style={{ color: 'var(--accent)' }}>{e.variant}</p>
                  <p className="mt-1 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>{e.year}</p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold leading-snug">{e.title}</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  {e.count} асуулт{e.durationMinutes ? `, ${e.durationMinutes} минут` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {e.topics.slice(0, 3).map((t) => (
                    <span key={t} className="badge">{topicName(t)}</span>
                  ))}
                  {e.topics.length > 3 && <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>+{e.topics.length - 3}</span>}
                </div>
              </div>
              <div className="shrink-0 text-right text-xs font-bold">
                {locked ? <span className="text-lg">🔒</span> : res ? <span className="badge-ok badge">{res.score}/{res.total}</span> : e.free ? <span className="badge badge-ok">Үнэгүй</span> : null}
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
  const { membership } = useAuth();
  const active = membership?.premium || false;
  const [progress, setProgress] = useState({});
  const [topicId, setTopicId] = useState((topics.find((t) => t.available) || topics[0])?.id);
  const [open, setOpen] = useState('EASY');
  const topic = topics.find((t) => t.id === topicId);

  useEffect(() => {
    fetch('/api/progress', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { progress: {} }))
      .then((d) => setProgress(d.progress || {}))
      .catch(() => {});
  }, []);

  const resetSet = async (key) => {
    await fetch(`/api/progress?set=${encodeURIComponent(key)}`, { method: 'DELETE' }).catch(() => {});
    setProgress((p) => {
      const { [key]: _r, ...rest } = p;
      return rest;
    });
  };

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar" role="tablist" aria-label="Сэдэв">
        {topics.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === topicId}
            onClick={() => setTopicId(t.id)}
            className={`pill flex items-center gap-1.5 ${t.id === topicId ? 'pill-on' : ''}`}
          >
            <span>{t.emoji}</span>
            {t.name}
            {!t.available && <span className="text-[10px] font-medium opacity-70">удахгүй</span>}
          </button>
        ))}
      </div>

      {topic && !topic.available && (
        <div className="card p-6 text-center text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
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
        <span className={`badge badge-on-accent ${level.badgeClass || ''}`}>{level.key}</span>
        <span className="flex-1 font-bold">{level.label}</span>
        {locked && <span aria-label="Түгжээтэй">🔒</span>}
        {!locked && meta.free && <span className="badge badge-ok">Үнэгүй</span>}
        <span className="text-sm font-extrabold" style={{ color: 'var(--accent)' }}>{completed}/{total}</span>
        <span className="transition-transform" style={{ color: 'var(--muted)', transform: open ? 'rotate(180deg)' : undefined }}>⌄</span>
      </button>
      <div className="px-4 pb-4 pt-3">
        <Bar value={completed} max={total} tone={level.barClass || 'bar-accent'} />
      </div>

      {open && (
        <div className="space-y-3 border-t p-4 text-sm" style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}>
          <p className="leading-relaxed" style={{ color: 'var(--muted)' }}>{level.hint}</p>
          {total === 0 ? (
            <p className="font-semibold" style={{ color: 'var(--muted)' }}>Энэ түвшний асуулт удахгүй нэмэгдэнэ.</p>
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
