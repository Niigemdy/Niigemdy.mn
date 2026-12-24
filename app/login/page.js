'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-client';

const GRADES = [9, 10, 11, 12];

function fmtPhone(digits) {
  return digits.length === 8 ? `${digits.slice(0, 4)} ${digits.slice(4)}` : digits;
}

function PasswordInput({ value, onChange, autoComplete = 'current-password' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder="Нууц үг"
        required
        minLength={4}
        autoComplete={autoComplete}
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

export default function LoginPage() {
  const { login, signup, user, ready } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
  e.preventDefault();

  if (busy) return;

  setError('');
  setBusy(true);

  try {
    const digits = phone.replace(/\D/g, '');

    const res = tab === 'login'
      ? await login(digits, password)
      : await signup(digits, password, grade);

    if (!res?.ok) {
      setError(res?.error || 'Хүсэлт амжилтгүй боллоо. Дахин оролдоно уу.');
      return;
    }

    router.push(
      res.data?.isNewUser ? '/profile?welcome=1' : '/dashboard'
    );
  } catch (err) {
    setError('Сервертэй холбогдож чадсангүй. Дахин оролдоно уу.');
  } finally {
    setBusy(false);
  }
}

  if (ready && user) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold tracking-tight">Миний бүртгэл</h1>
        <div className="card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-full text-lg font-extrabold overflow-hidden" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
              {user.avatar ? <img src={user.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : user.grade || '👤'}
            </span>
            <div>
              <p className="font-bold">{user.fullName || fmtPhone(user.phone)}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {user.grade ? `${user.grade}-р анги` : fmtPhone(user.phone)}
              </p>
            </div>
          </div>
          <div className="grid gap-2">
            <Link href="/dashboard" className="btn btn-primary w-full">Хяналтын самбар</Link>
            <Link href="/profile" className="btn btn-soft w-full">Профайл засах</Link>
          </div>
        </div>
      </div>
    );
  }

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
          <label className="mb-1 block text-xs font-bold">Утасны дугаар</label>
          <input
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="9911 2345"
            required
            autoComplete="tel"
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
            style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
          />
          <p className="mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>Монгол улсын 8 оронтай дугаар (Жишээ: 9911 2345)</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">Нууц үг</label>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} />
        </div>

        {tab === 'signup' && (
          <div>
            <p className="mb-1.5 text-xs font-bold">Анги</p>
            <div className="grid grid-cols-4 gap-2">
              {GRADES.map((g) => (
                <button key={g} type="button" onClick={() => setGrade(g)} aria-pressed={grade === g} className={`pill text-center ${grade === g ? 'pill-on' : ''}`}>
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <p className="inset-panel p-3 text-xs font-semibold" style={{ color: '#e11d48' }}>{error}</p>}

        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? '…' : tab === 'login' ? 'Нэвтрэх' : 'Бүртгүүлэх'}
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
