'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth-client';
import { fmtDate, fmtPrice } from '@/lib/format';

// Admin dashboard — every number and action goes through /api/admin/*,
// which enforces server-side RBAC (owner > admin > editor). Nothing here
// is trusted on the client alone.

const TABS = [
  ['overview', 'Тойм'],
  ['students', 'Сурагчид'],
  ['content', 'Асуулт/Сорил'],
  ['pricing', 'Контент/Багц'],
  ['comms', 'Зарлал/Тохиргоо'],
  ['team', 'Багийн эрх'],
  ['audit', 'Аудит'],
];

const ROLE_LABEL = { owner: 'ЭЗЭН', admin: 'Админ', editor: 'Агуулгын редактор', student: 'Сурагч' };

function fmtDateTime(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('mn-MN', { dateStyle: 'short', timeStyle: 'short' });
}

function Toast({ msg, tone }) {
  if (!msg) return null;
  return (
    <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-bold shadow-lg" style={{ background: tone === 'bad' ? '#e11d48' : 'var(--accent)', color: '#fff' }}>
      {msg}
    </div>
  );
}

async function api(path, opts) {
  const r = await fetch(path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Алдаа гарлаа.');
  return data;
}

export default function AdminPage() {
  const { user, ready } = useAuth();
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const say = useCallback((msg, tone) => {
    setToast({ msg, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  if (ready && (!user || !['owner', 'admin', 'editor'].includes(user.role))) {
    return (
      <div className="card space-y-3 p-6 text-center">
        <div className="text-4xl">⛔</div>
        <h1 className="text-lg font-extrabold">Хандалт хаагдсан</h1>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>Энэ хэсэгт зөвхөн админ, редактор хүрдэг.</p>
      </div>
    );
  }
  if (!ready || !user) return <div className="card h-64 animate-pulse" style={{ background: 'var(--surface-2)' }} />;

  const isOwner = user.role === 'owner';
  const isAdmin = ['owner', 'admin'].includes(user.role);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">Админ самбар</h1>
        <span className="badge badge-on-accent">{ROLE_LABEL[user.role]}</span>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar" role="tablist">
        {TABS.filter(([k]) =>
          k === 'team' ? isOwner : ['students', 'pricing', 'comms', 'audit'].includes(k) ? isAdmin : true
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`pill ${tab === k ? 'pill-on' : ''}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <OverviewTab say={say} />}
      {tab === 'students' && <StudentsTab say={say} />}
      {tab === 'content' && <ContentTab say={say} />}
      {tab === 'pricing' && <PricingTab say={say} />}
      {tab === 'comms' && <CommsTab say={say} />}
      {tab === 'team' && isOwner && <TeamTab say={say} />}
      {tab === 'audit' && <AuditTab />}

      <Toast {...(toast || {})} />
    </div>
  );
}

/* ── Overview ───────────────────────────────────────────── */
function OverviewTab({ say }) {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/admin/overview').then(setD).catch((e) => say(e.message, 'bad')); }, []); // eslint-disable-line
  if (!d) return <div className="card h-40 animate-pulse" style={{ background: 'var(--surface-2)' }} />;

  const cards = [
    ['Сурагчид', d.students, '👥'],
    ['Идэвхтэй Premium', d.activePremium, '⭐'],
    ['FREE төлөвлөгөө', d.freeStudents, '🆓'],
    ['Хугацаа дууссан', d.expired, '⌛'],
    ['Баталгаат орлого', fmtPrice(d.revenueApproved), '💰'],
    ['Хүлээгдэж буй төлбөр', d.pendingPayments, '⏳'],
    ['Асуултууд', d.questions, '❓'],
    ['Сорил / Дасгал', `${d.exams}/${d.drills}`, '📝'],
    ['Видео / PDF', `${d.videos}/${d.pdfs}`, '🎬'],
    ['7 хоногийн идэвх', `${d.results7} дүн / ${d.logins7} нэвтрэлт`, '📈'],
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map(([label, value, icon]) => (
          <div key={label} className="card p-3.5">
            <p className="text-lg">{icon}</p>
            <p className="mt-1 truncate text-xl font-extrabold" style={{ color: 'var(--accent)' }}>{value}</p>
            <p className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>{label}</p>
          </div>
        ))}
      </div>
      <div className="card p-4">
        <p className="mb-2 text-xs font-extrabold">Сурагчдын бүртгэл (14 хоног)</p>
        <div className="flex h-20 items-end gap-1">
          {Object.entries(d.signupTrend || {}).map(([k, v]) => (
            <div key={k} className="flex-1" title={`${k}: ${v}`}>
              <div className="w-full rounded-t" style={{ height: `${Math.max(4, v * 18)}px`, background: 'var(--accent)', opacity: v ? 1 : 0.25 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Students ─────────────────────────────────────────── */
function StudentsTab({ say }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [rows, setRows] = useState(null);
  const [sel, setSel] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = useCallback(() => {
    api(`/api/admin/students?q=${encodeURIComponent(q)}&status=${status}`).then((d) => setRows(d.students)).catch((e) => say(e.message, 'bad'));
  }, [q, status, say]);
  useEffect(load, [load]);

  async function act(userId, action, extra = {}) {
    try {
      await api('/api/admin/students', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, action, ...extra }) });
      say('Хийлээ ✓');
      load();
      if (detail?.id === userId) setDetail({ ...detail, id: userId }); // refresh detail below
      if (sel === userId) openDetail(userId);
    } catch (e) { say(e.message, 'bad'); }
  }

  async function openDetail(id) {
    setSel(id);
    try {
      const d = await api(`/api/admin/students?q=${encodeURIComponent(String(id))}&status=all`);
      // search by phone/name may miss; find by id in results
      const row = (d.students || []).find((s) => s.id === id) || (d.students || [])[0];
      if (row) {
        const [hist, results] = await Promise.all([
          api(`/api/admin/students/${id}/history`).catch(() => ({ history: [], results: [] })),
        ]);
        setDetail({ ...row, ...hist });
      }
    } catch { setDetail(null); }
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap gap-2 p-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Утас / нэр / и-мэйл хайх…"
          className="min-w-40 flex-1 rounded-xl px-3 py-2 text-sm outline-none"
          style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
        />
        {['all', 'premium', 'free', 'expired', 'suspended'].map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`pill !py-1.5 !text-xs ${status === s ? 'pill-on' : ''}`}>
            {{ all: 'Бүгд', premium: 'Premium', free: 'FREE', expired: 'Дууссан', suspended: 'Хаалттай' }[s]}
          </button>
        ))}
      </div>

      {rows === null ? (
        <div className="card h-40 animate-pulse" style={{ background: 'var(--surface-2)' }} />
      ) : rows.length === 0 ? (
        <p className="card p-6 text-center text-sm" style={{ color: 'var(--muted)' }}>Илэрц олдсонгүй.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((s) => (
            <div key={s.id} className="card p-3.5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-extrabold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  {s.avatar ? <img src={s.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : (s.fullName?.[0] || '👤')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{s.fullName || 'Нэргүй'} <span style={{ color: 'var(--muted)' }}>· {s.phone}</span></p>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    {s.membership?.plan ? `${s.membership.plan.toUpperCase()}${s.membership.status !== 'active' ? ` (${s.membership.status})` : ''}` : 'FREE'}
                    {s.membership?.expiresAt ? ` → ${fmtDate(s.membership.expiresAt)}` : ''} · {s.examCount} сорил · {s.xp} XP
                    {s.pendingPayments ? ` · ⏳${s.pendingPayments} төлбөр` : ''}
                  </p>
                </div>
                <button className="btn btn-soft !py-1.5 !text-xs" onClick={() => (sel === s.id ? setSel(null) : openDetail(s.id))}>
                  {sel === s.id ? 'Хаах' : 'Дэлгэрэнгүй'}
                </button>
              </div>

              {sel === s.id && (
                <div className="mt-3 space-y-3 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                  <div className="grid gap-1 text-xs" style={{ color: 'var(--muted)' }}>
                    <span>{s.email || 'и-мэйлгүй'} · {s.school || 'сургуульгүй'} · {s.grade ? `${s.grade}-р анги` : 'анги тодорхойгүй'}{s.targetScore ? ` · зорилт ${s.targetScore}` : ''}</span>
                    <span>Бүртгүүлсэн: {fmtDate(s.createdAt)} · Сүүлд нэвтэрсэн: {fmtDateTime(s.lastLoginAt)}</span>
                    <span>Сорилын дүн: {s.totalScore} оноо (нийт {s.examCount})</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <select id={`plan-${s.id}`} className="rounded-xl px-3 py-1.5 text-xs" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}>
                      {['1m', '3m', 'until-eesh', '1y'].map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                    <button className="btn btn-primary !py-1.5 !text-xs" onClick={(e) => act(s.id, 'grant', { planId: e.target.previousElementSibling.value })}>Эрх олгох</button>
                    <button className="btn btn-soft !py-1.5 !text-xs" onClick={() => { const d = prompt('Хэдэн хоног сунгах? (тоо)', '30'); if (d) act(s.id, 'extend', { days: Number(d) }); }}>Сунгах</button>
                    <button className="btn btn-soft !py-1.5 !text-xs" onClick={() => { const d = prompt('Дуусах огноо (YYYY-MM-DD)', new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)); if (d) act(s.id, 'set_expiry', { date: d }); }}>Огноо өөрчлөх</button>
                    <button className="btn btn-soft !py-1.5 !text-xs" onClick={() => act(s.id, 'revoke')}>Хураах</button>
                    {s.status === 'active' ? (
                      <button className="btn btn-soft !py-1.5 !text-xs" onClick={() => act(s.id, 'suspend')}>Түр хаах</button>
                    ) : (
                      <button className="btn btn-soft !py-1.5 !text-xs" onClick={() => act(s.id, 'reactivate')}>Сэргээх</button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Questions & Exams ────────────────────────────────── */
function ContentTab({ say }) {
  const [questions, setQuestions] = useState(null);
  const [sets, setSets] = useState(null);
  const [csv, setCsv] = useState('');
  const [importSet, setImportSet] = useState('');

  const load = useCallback(() => {
    api('/api/admin/questions').then((d) => setQuestions(d.questions)).catch((e) => say(e.message, 'bad'));
    api('/api/admin/exams').then((d) => setSets(d.sets)).catch((e) => say(e.message, 'bad'));
  }, [say]);
  useEffect(load, [load]);

  async function runImport() {
    try {
      const d = await api('/api/admin/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv, setId: importSet || null }) });
      say(`Импорт: ${d.created} шинэ, ${d.updated} шинэчлэгдсэн, ${d.skipped.length} алдаатай мөр`);
      setCsv('');
      load();
    } catch (e) { say(e.message, 'bad'); }
  }

  async function togglePublish(q) {
    try {
      await api('/api/admin/questions', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...q, status: q.status === 'published' ? 'draft' : 'published', verified: !!q.verified }) });
      say('Төлөв өөрчлөгдлөө ✓'); load();
    } catch (e) { say(e.message, 'bad'); }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-2 p-4">
        <p className="text-sm font-extrabold">CSV импорт</p>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>Баганууд: <code>id,topic,level,text,options,answer,explanation</code> — options-ийг <code>|</code>-аар тусгаарлана. Импортлогдсон асуулт draft төлөвтэй, шалгаж баталгаажуулсны дараа нийтлэнэ.</p>
        <input value={importSet} onChange={(e) => setImportSet(e.target.value)} placeholder="Сорилын ID (сонголттой: 2026/A)" className="w-full rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
        <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={5} placeholder={'text,options,answer,explanation\n"Асуулт...","Хариулт1|Хариулт2|Хариулт3","B","Тайлбар..."}'} className="w-full rounded-xl p-3 font-mono text-xs" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
        <button className="btn btn-primary !py-2 !text-xs" onClick={runImport} disabled={!csv.trim()}>Импортлох</button>
      </div>

      {sets && (
        <div className="card p-4">
          <p className="mb-2 text-sm font-extrabold">Сорилууд ({sets.length})</p>
          <div className="space-y-1.5">
            {sets.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-2)' }}>
                <span className="truncate font-semibold">{s.title}</span>
                <span style={{ color: 'var(--muted)' }}>{s.kind === 'exam' ? `${s.year}·${s.variant}` : s.level} · {s.count} асуулт · {s.free ? 'ҮНЭГҮЙ' : 'PREMIUM'} · {s.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {questions !== null && (
        <div className="card p-4">
          <p className="mb-2 text-sm font-extrabold">Асуултууд ({questions.length})</p>
          <div className="space-y-1.5">
            {questions.slice(0, 50).map((q) => (
              <div key={q.id} className="flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-2)' }}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{q.text}</span>
                  <span style={{ color: 'var(--muted)' }}>{q.topic || '—'} · хариулт {q.answer} · {q.verified ? '✓ баталгаажсан' : 'баталгаажаагүй'} · {q.status}</span>
                </span>
                <button className="btn btn-soft !py-1 !text-[11px]" onClick={() => togglePublish(q)}>{q.status === 'published' ? 'Ноороглох' : 'Нийтлэх'}</button>
              </div>
            ))}
            {questions.length > 50 && <p className="text-center text-xs" style={{ color: 'var(--muted)' }}>…эхний 50 (нийт {questions.length})</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Pricing & plans ──────────────────────────────────── */
function PricingTab({ say }) {
  const [plans, setPlans] = useState(null);
  const [payments, setPayments] = useState(null);
  const [payStatus, setPayStatus] = useState('pending');

  const load = useCallback(() => {
    api('/api/admin/plans').then((d) => setPlans(d.plans)).catch((e) => say(e.message, 'bad'));
    api(`/api/admin/payments?status=${payStatus}`).then((d) => setPayments(d.payments)).catch((e) => say(e.message, 'bad'));
  }, [payStatus, say]);
  useEffect(load, [load]);

  async function savePlan(p, patch) {
    try {
      await api('/api/admin/plans', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id, ...patch }) });
      say('Багц хадгалагдлаа ✓'); load();
    } catch (e) { say(e.message, 'bad'); }
  }

  async function review(id, action) {
    try {
      await api('/api/admin/payments', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId: id, action }) });
      say(action === 'approve' ? 'Төлбөр баталгаажлаа, эрх идэвхжлээ ✓' : 'Татгалзсан'); load();
    } catch (e) { say(e.message, 'bad'); }
  }

  return (
    <div className="space-y-4">
      {plans && (
        <div className="card p-4">
          <p className="mb-2 text-sm font-extrabold">Багцууд (үнэ/хугацаа шууд засагдана)</p>
          <div className="space-y-2">
            {plans.map((p) => (
              <PlanRow key={p.id} plan={p} onSave={(patch) => savePlan(p, patch)} />
            ))}
          </div>
        </div>
      )}

      <div className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-extrabold">Төлбөрийн түүх</p>
          <div className="flex gap-1">
            {['pending', 'approved', 'rejected', 'all'].map((s) => (
              <button key={s} onClick={() => setPayStatus(s)} className={`pill !py-1 !text-[11px] ${payStatus === s ? 'pill-on' : ''}`}>
                {{ pending: 'Хүлээгдэж буй', approved: 'Баталгаат', rejected: 'Татгалзсан', all: 'Бүгд' }[s]}
              </button>
            ))}
          </div>
        </div>
        {payments === null ? (
          <div className="h-20 animate-pulse rounded-xl" style={{ background: 'var(--surface-2)' }} />
        ) : payments.length === 0 ? (
          <p className="py-4 text-center text-xs" style={{ color: 'var(--muted)' }}>Илэрцгүй.</p>
        ) : (
          <div className="space-y-1.5">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-2)' }}>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{p.phone} · {p.plan_name} · {fmtPrice(p.amount)}</span>
                  <span style={{ color: 'var(--muted)' }}>утга: «{p.ref || '—'}» · {fmtDateTime(p.created_at)}{p.reviewer_phone ? ` · шалгасан ${p.reviewer_phone}` : ''}</span>
                </span>
                {p.status === 'pending' ? (
                  <span className="flex shrink-0 gap-1">
                    <button className="btn btn-primary !py-1 !text-[11px]" onClick={() => review(p.id, 'approve')}>Батлах</button>
                    <button className="btn btn-soft !py-1 !text-[11px]" onClick={() => review(p.id, 'reject')}>Татгалзах</button>
                  </span>
                ) : (
                  <span className={`badge shrink-0 ${p.status === 'approved' ? 'badge-ok' : 'badge-bad'}`}>
                    {p.status === 'approved' ? 'БАТАЛГААТСАН' : 'ТАТГАЛЗСАН'}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PlanRow({ plan, onSave }) {
  const [price, setPrice] = useState(plan.price);
  const [days, setDays] = useState(plan.days);
  const [active, setActive] = useState(!!plan.active);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-2)' }}>
      <span className="w-24 font-extrabold">{plan.name}</span>
      <input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} className="w-24 rounded-lg px-2 py-1" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} aria-label="Үнэ" />
      <input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-20 rounded-lg px-2 py-1" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} aria-label="Хоног" />
      <span style={{ color: 'var(--muted)' }}>хоног{plan.until_eesh ? ' (ЭЕШ хүртэл)' : ''}</span>
      <label className="flex items-center gap-1"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> идэвхтэй</label>
      <button className="btn btn-soft !py-1 !text-[11px] ml-auto" onClick={() => onSave({ price, days, active })}>Хадгалах</button>
    </div>
  );
}

/* ── Announcements & settings ─────────────────────────── */
function CommsTab({ say }) {
  const [anns, setAnns] = useState(null);
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState({ title: '', body: '', audience: 'all' });

  const load = useCallback(() => {
    api('/api/admin/announcements').then((d) => setAnns(d.announcements)).catch(() => setAnns([]));
    api('/api/admin/settings').then((d) => setSettings(d.settings)).catch(() => setSettings({}));
  }, []);
  useEffect(load, [load]);

  async function create() {
    try {
      await api('/api/admin/announcements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      say('Зарлал нийтлэгдлээ ✓'); setForm({ title: '', body: '', audience: 'all' }); load();
    } catch (e) { say(e.message, 'bad'); }
  }

  async function toggle(a) {
    try {
      await api('/api/admin/announcements', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id, active: !a.active }) });
      load();
    } catch (e) { say(e.message, 'bad'); }
  }

  async function saveSetting(key, value) {
    try {
      await api('/api/admin/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [key]: value }) });
      say('Тохиргоо хадгалагдлаа ✓'); load();
    } catch (e) { say(e.message, 'bad'); }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-2 p-4">
        <p className="text-sm font-extrabold">Шинэ зарлал</p>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Гарчиг" className="w-full rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
        <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={3} placeholder="Агуулга…" className="w-full rounded-xl p-3 text-sm" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
        <div className="flex gap-2">
          {['all', 'free', 'premium'].map((a) => (
            <button key={a} onClick={() => setForm({ ...form, audience: a })} className={`pill !py-1.5 !text-xs ${form.audience === a ? 'pill-on' : ''}`}>
              {{ all: 'Бүгд', free: 'FREE сурагчид', premium: 'Premium сурагчид' }[a]}
            </button>
          ))}
        </div>
        <button className="btn btn-primary !py-2 !text-xs" onClick={create} disabled={!form.title || !form.body}>Нийтлэх</button>
      </div>

      {anns && (
        <div className="card p-4">
          <p className="mb-2 text-sm font-extrabold">Зарлалууд</p>
          <div className="space-y-1.5">
            {anns.length === 0 && <p className="text-xs" style={{ color: 'var(--muted)' }}>Зарлал байхгүй.</p>}
            {anns.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-2)' }}>
                <span className="min-w-0">
                  <span className="block truncate font-bold">{a.title}</span>
                  <span style={{ color: 'var(--muted)' }}>{a.audience} · {a.active ? 'идэвхтэй' : 'идэвхгүй'}</span>
                </span>
                <button className="btn btn-soft !py-1 !text-[11px]" onClick={() => toggle(a)}>{a.active ? 'Хаах' : 'Идэвхжүүлэх'}</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {settings && (
        <div className="card space-y-3 p-4">
          <p className="text-sm font-extrabold">Платформын тохиргоо</p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold">ЭЕШ-ийн огноо:</span>
            <input type="date" defaultValue={settings.eesh_date || ''} onChange={(e) => e.target.value && saveSetting('eesh_date', e.target.value)} className="rounded-lg px-2 py-1" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold">Өдөр тутмын зорилт (XP):</span>
            <input type="number" defaultValue={settings.daily_goal || 20} onBlur={(e) => saveSetting('daily_goal', Number(e.target.value))} className="w-20 rounded-lg px-2 py-1" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Team (RBAC, owner only) ──────────────────────────── */
function TeamTab({ say }) {
  const [team, setTeam] = useState(null);
  const [form, setForm] = useState({ phone: '', password: '', role: 'editor', fullName: '' });

  const load = useCallback(() => {
    api('/api/admin/team').then((d) => setTeam(d.team)).catch((e) => say(e.message, 'bad'));
  }, [say]);
  useEffect(load, [load]);

  async function add() {
    try {
      await api('/api/admin/team', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      say('Багийн гишүүн нэмэгдлээ ✓'); setForm({ phone: '', password: '', role: 'editor', fullName: '' }); load();
    } catch (e) { say(e.message, 'bad'); }
  }

  async function change(userId, patch) {
    try {
      await api('/api/admin/team', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, ...patch }) });
      say('Өөрчлөлт хийгдлээ ✓'); load();
    } catch (e) { say(e.message, 'bad'); }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-2 p-4">
        <p className="text-sm font-extrabold">Багийн шинэ гишүүн (зөвхөн ЭЗЭН)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 8) })} placeholder="Утас (9911…)" className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
          <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Нэр" className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
          <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Нууц үг (6+)" type="password" className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }} />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}>
            <option value="editor">Агуулгын редактор</option>
            <option value="admin">Админ</option>
          </select>
        </div>
        <button className="btn btn-primary !py-2 !text-xs" onClick={add} disabled={form.phone.length !== 8 || form.password.length < 6}>Нэмэх</button>
      </div>

      {team && (
        <div className="card p-4">
          <p className="mb-2 text-sm font-extrabold">Баг ({team.length})</p>
          <div className="space-y-1.5">
            {team.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-2)' }}>
                <span className="min-w-0">
                  <span className="block truncate font-bold">{m.full_name || m.phone} <span className="badge badge-on-accent">{ROLE_LABEL[m.role]}</span></span>
                  <span style={{ color: 'var(--muted)' }}>{m.phone} · {m.status} · сүүлд {fmtDateTime(m.last_login_at)}</span>
                </span>
                {m.role === 'owner' ? (
                  <span className="shrink-0 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>Хамгаалагдсан</span>
                ) : (
                  <span className="flex shrink-0 gap-1">
                    <button className="btn btn-soft !py-1 !text-[11px]" onClick={() => change(m.id, { role: m.role === 'admin' ? 'editor' : 'admin' })}>
                      {m.role === 'admin' ? 'Редактор болгох' : 'Админ болгох'}
                    </button>
                    <button className="btn btn-soft !py-1 !text-[11px]" onClick={() => change(m.id, { status: m.status === 'active' ? 'suspended' : 'active' })}>
                      {m.status === 'active' ? 'Хаах' : 'Сэргээх'}
                    </button>
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Audit log ────────────────────────────────────────── */
function AuditTab() {
  const [log, setLog] = useState(null);
  useEffect(() => { api('/api/admin/settings').then((d) => setLog(d.auditLog || [])).catch(() => setLog([])); }, []);
  if (!log) return <div className="card h-40 animate-pulse" style={{ background: 'var(--surface-2)' }} />;
  return (
    <div className="card p-4">
      <p className="mb-2 text-sm font-extrabold">Аудит лог (сүүлийн 200)</p>
      <div className="space-y-1">
        {log.length === 0 && <p className="text-xs" style={{ color: 'var(--muted)' }}>Бүртгэл байхгүй.</p>}
        {log.map((a) => (
          <div key={a.id} className="rounded-xl px-3 py-1.5 text-xs" style={{ background: 'var(--surface-2)' }}>
            <span className="font-bold">{a.actor_phone}</span> · <span style={{ color: 'var(--accent)' }}>{a.action}</span> · {a.target_type}#{a.target_id} · {fmtDateTime(a.at)}
          </div>
        ))}
      </div>
    </div>
  );
}
