
'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';

const AuthCtx = createContext(null);

async function authRequest(url, payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error('Сервер буруу хариу илгээлээ.');
    }

    if (!response.ok) {
      throw new Error(data.error || 'Хүсэлт амжилтгүй боллоо.');
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Хүсэлт удааширлаа. Дахин оролдоно уу.');
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/me', {
        cache: 'no-store',
      });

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
    try {
      const data = await authRequest('/api/auth/login', {
        phone,
        password,
      });

      setAccount(data);
      return { ok: true, data };
    } catch (error) {
      return {
        ok: false,
        error: error.message || 'Нэвтэрч чадсангүй.',
      };
    }
  }, []);

  const signup = useCallback(async (phone, password, grade, fullName) => {
    try {
      const data = await authRequest('/api/auth/signup', {
        phone,
        password,
        grade,
        fullName,
      });

      setAccount(data);
      return { ok: true, data };
    } catch (error) {
      return {
        ok: false,
        error: error.message || 'Бүртгүүлж чадсангүй.',
      };
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
    });

    setAccount(null);
  }, []);

  const updateProfile = useCallback(async (patch) => {
    try {
      const r = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });

      const data = await r.json();

      if (!r.ok) {
        return {
          ok: false,
          error: data.error || 'Хадгалж чадсангүй.',
        };
      }

      setAccount(data);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Сервертэй холбогдож чадсангүй.',
      };
    }
  }, []);

  return (
    <AuthCtx.Provider
      value={{
        account,
        user: account?.user || null,
        membership: account?.membership || null,
        ready,
        login,
        signup,
        logout,
        updateProfile,
        refresh,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
