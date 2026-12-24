'use client';
// Auth context backed by the real server session (/api/auth/*).
// Cookie-based httpOnly sessions — no passwords or secrets in the client.

import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(null); // { user, membership }
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await r.json();
      setAccount(data.user ? data : null);
    } catch {
      setAccount(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setReady(true));
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const login = useCallback(async (phone, password) => {
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password }),
    });
    const data = await r.json();
    if (!r.ok) return { ok: false, error: data.error || 'Нэвтэрч чадсангүй.' };
    setAccount(data);
    return { ok: true, data };
  }, []);

  const signup = useCallback(async (phone, password, grade, fullName) => {
    const r = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password, grade, fullName }),
    });
    const data = await r.json();
    if (!r.ok) return { ok: false, error: data.error || 'Бүртгүүлж чадсангүй.' };
    setAccount(data);
    return { ok: true, data };
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setAccount(null);
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const r = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await r.json();
    if (!r.ok) return { ok: false, error: data.error || 'Хадгалж чадсангүй.' };
    setAccount(data);
    return { ok: true };
  }, []);

  return (
    <AuthCtx.Provider value={{ account, user: account?.user || null, membership: account?.membership || null, ready, login, signup, logout, updateProfile, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
