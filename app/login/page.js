'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { normalizePhone } from '@/lib/user';

const GRADES = [9, 10, 11, 12];

function fmtPhone(digits) {
  // 99112345 → 9911 2345
  return digits.length === 8 ? `${digits.slice(0, 4)} ${digits.slice(4)}` : digits;
}

function PasswordInput({ value, onChange, placeholder = 'Нууц үг' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required
        minLength={4}
        autoComplete="current-password"
        className="w-full rounded-xl px-3.5 py-2.5 pr-12 text-sm outline-none"
        style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Нууц үг нуух' : 'Нууц үг харах'}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold"
        style={{ color: 'var(--muted)' }}
      >
        {show ? '🙈' : '👁'}
      </button>
    </div>
  );
}

function PhoneInput({ value, onChange }) {
  return (
    <input
      type="tel"
      inputMode="numeric"
      value={value}
      onChange={(e) => onChange(normalizePhone(e.target.value).slice(0, 8))}
      placeholder="9911 2345"
      required
      autoComplete="tel"
      className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
      style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
    />
  );
}

export default function LoginPage() {
  const { user, ready, login, signup, logout } = useAuth();
  const [tab, setTab] = useState('login'); // 'login' | 'signup'
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState(null);
  const [error, setError] = useState('');

  function submit(e) {
    e.preventDefault();
    setError('');
    const res = tab === 'login' ? login(phone, password) : signup(phone, password, grade);
    if (!res.ok) setError(res.error);
  }

  /* ── Logged-in profile view ─────────────────────────────── */
  if (ready && user) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold tracking-tight">Миний бүртгэл</h1>
        <div className="card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span
              className="grid h-12 w-12 place-items-center rounded-full text-lg font-extrabold"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--border)' }}
            >
              {String(user.grade)}
            </span>
            <div>
              <p className="font-bold">{fmtPhone(user.phone)}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>{user.grade}-р ангийн сурагч</p>
            </div>
          </div>
          <div className="rounded-xl p-3 text-xs leading-relaxed" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
            Дасгал, сорилын дэвсгэр болон эрхийн мэдээлэл таны бүртгэлд хадгалагдана.
          </div>
          <div className="grid gap-2">
            <Link href="/exams" className="btn btn-primary w-full">Бэлтгэлээ үргэлжлүүлэх</Link>
            <button type="button" className="btn btn-soft w-full" onClick={logout}>
              Өөр бүртгэлээр нэвтрэх
            </button>
            <button
              type="button"
              className="w-full py-1 text-center text-xs font-bold"
              style={{ color: 'var(--muted)' }}
              onClick={logout}
            >
              Гарах
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Login / Signup forms ──────────────────────────────── */
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold tracking-tight">Нэвтрэх</h1>

      <div role="tablist" className="grid grid-cols-2 rounded-2xl p-1 segment">
        {[['login', 'Нэвтрэх'], ['signup', 'Бүртгүүлэх']].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => { setTab(k); setError(''); }}
            className={`rounded-xl py-2.5 text-sm font-bold transition ${tab === k ? 'segment-btn-on' : ''}`}
            style={tab !== k ? { color: 'var(--muted)' } : undefined}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="card space-y-4 p-6">
        <div>
          <label className="mb-1 block text-xs font-bold" htmlFor="phone">
            Утасны дугаар
          </label>
          <PhoneInput value={phone} onChange={setPhone} id="phone" />
          <p className="mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>
            Монгол улсын 8 оронтай дугаар (Жишээ: 9911 2345)
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold" htmlFor="password">
            Нууц үг
          </label>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        {tab === 'signup' && (
          <div>
            <p className="mb-1.5 text-xs font-bold">Анги</p>
            <div className="grid grid-cols-4 gap-2">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  aria-pressed={grade === g}
                  className={`pill text-center ${grade === g ? 'pill-on' : ''}`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="inset-panel p-3 text-xs font-semibold" style={{ color: '#e11d48' }}>
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary w-full">
          {tab === 'login' ? 'Нэвтрэх' : 'Бүртгүүлэх'}
        </button>

        {tab === 'login' && (
          <p className="text-center text-xs" style={{ color: 'var(--muted)' }}>
            Бүртгэлгүй юу? Дээрх «Бүртгүүлэх» табаар шууд үүсгээрэй.
          </p>
        )}
      </form>
    </div>
  );
}
