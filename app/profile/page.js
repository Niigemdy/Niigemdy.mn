'use client';
import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-client';

const TARGET_SCORES = [500, 600, 650, 700, 750, 800];

// Profile setup/edit: full name, email, school, grade, target ЭЕШ score,
// profile picture. Mobile-friendly single column; only what the product
// needs. After signup (?welcome=1) it continues to the welcome experience.
export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="card h-64 animate-pulse" style={{ background: 'var(--surface-2)' }} />}>
      <ProfileForm />
    </Suspense>
  );
}

function ProfileForm() {
  const { user, ready, updateProfile, logout } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const isWelcome = params.get('welcome') === '1';
  const fileRef = useRef(null);

  const [form, setForm] = useState({ fullName: '', email: '', school: '', grade: null, targetScore: null, avatar: null });
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName || '',
        email: user.email || '',
        school: user.school || '',
        grade: user.grade || null,
        targetScore: user.targetScore || null,
        avatar: null,
      });
      setAvatarPreview(user.avatar || null);
    }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ready && !user) {
    return (
      <div className="card space-y-4 p-6 text-center">
        <p className="font-bold">Профайл үүсгэхийн тулд нэвтэрч орно уу.</p>
        <Link href="/login" className="btn btn-primary w-full">Нэвтрэх</Link>
      </div>
    );
  }
  if (!ready || !user) return <div className="skeleton card h-64" />;

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setSaved(false); };

  function pickAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Зураг оруулна уу.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (dataUrl.length > 200 * 1024) { setError('Зургийн хэмжээ 200KB хэтэрч байна.'); return; }
      setError('');
      setAvatarPreview(dataUrl);
      setForm((f) => ({ ...f, avatar: dataUrl }));
    };
    reader.readAsDataURL(file);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await updateProfile({
      fullName: form.fullName,
      email: form.email,
      school: form.school,
      grade: form.grade || 0,
      targetScore: form.targetScore || 0,
      ...(form.avatar !== null ? { avatar: form.avatar } : {}),
    });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    if (isWelcome) {
      router.push(`/welcome${form.fullName ? `?name=${encodeURIComponent(form.fullName)}` : ''}`);
    } else {
      setSaved(true);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold tracking-tight">{isWelcome ? 'Танилцуулгаа үүсгэе' : 'Миний профайл'}</h1>
      {isWelcome && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Нэрээ оруулбал бэлдэлт чинь чамд хувьсан аялал болно. Дараа нь хүсэлтэйгээр засаж болно.
        </p>
      )}

      <form onSubmit={save} className="card space-y-4 p-6">
        <div className="flex items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full text-2xl font-extrabold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
            {avatarPreview ? <img src={avatarPreview} alt="" className="h-full w-full rounded-full object-cover" /> : (form.fullName ? form.fullName[0] : '👤')}
          </span>
          <div>
            <button type="button" className="btn btn-soft !py-2 !text-xs" onClick={() => fileRef.current?.click()}>
              Зураг сонгох
            </button>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>Хэмжээ 200KB хүртэл (шаардлагагүй)</p>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickAvatar} />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">Овог нэр *</label>
          <input
            value={form.fullName}
            onChange={(e) => set('fullName', e.target.value)}
            required
            placeholder="Таны бүтэн нэр"
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
            style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">И-мэйл (сонголттой)</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
            style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">Сургууль (сонголттой)</label>
          <input
            value={form.school}
            onChange={(e) => set('school', e.target.value)}
            placeholder="Сургуулийн нэр"
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
            style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
          />
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold">Анги</p>
          <div className="grid grid-cols-4 gap-2">
            {[9, 10, 11, 12].map((g) => (
              <button key={g} type="button" onClick={() => set('grade', g)} aria-pressed={form.grade === g} className={`pill text-center ${form.grade === g ? 'pill-on' : ''}`}>
                {g}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold">ЭЕШ-ийн зорилтот оноо</p>
          <div className="grid grid-cols-3 gap-2">
            {TARGET_SCORES.map((t) => (
              <button key={t} type="button" onClick={() => set('targetScore', t)} aria-pressed={form.targetScore === t} className={`pill text-center ${form.targetScore === t ? 'pill-on' : ''}`}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="inset-panel p-3 text-xs font-semibold" style={{ color: '#e11d48' }}>{error}</p>}
        {saved && <p className="inset-panel p-3 text-xs font-semibold" style={{ color: '#0e9f6e' }}>Профайл хадгалагдлаа ✓</p>}

        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? '…' : isWelcome ? 'Үргэлжлүүлэх' : 'Хадгалах'}
        </button>
      </form>

      {!isWelcome && (
        <button
          className="w-full py-2 text-center text-xs font-bold"
          style={{ color: 'var(--muted)' }}
          onClick={async () => { await logout(); router.push('/login'); }}
        >
          Бүртгэлээс гарах
        </button>
      )}
    </div>
  );
}
