'use client';
// Auth state: signup/login/logout with a Mongolian phone number + password.
// Everything stays in localStorage (see lib/user.js) — structured so a real
// backend can replace the storage calls later without changing the UI.

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  readUsers,
  writeUsers,
  readSession,
  writeSession,
  normalizePhone,
  isValidPhone,
} from '@/lib/user';
import { migrateLegacyData } from '@/lib/storage';

// Deterministic hash for the demo store — NOT real security. Replaced by the
// backend's bcrypt/argon2 when one exists.
function simpleHash(password, salt) {
  let h = 0;
  const s = salt + password;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
    h ^= h << 13;
    h >>>= 0;
    h ^= h >> 17;
  }
  return String(h);
}

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { phone, grade } of the logged-in user
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => {
      const ses = readSession();
      const users = readUsers();
      const u = ses && users[ses.phone] ? { phone: ses.phone, grade: users[ses.phone].grade } : null;
      setUser(u);
    };
    load();
    setReady(true);
    window.addEventListener('niigemdy:auth', load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener('niigemdy:auth', load);
      window.removeEventListener('storage', load);
    };
  }, []);

  const login = useCallback((phoneInput, password) => {
    const phone = normalizePhone(phoneInput);
    if (!isValidPhone(phone)) return { ok: false, error: 'Утасны дугаар буруу байна. 8 оронтай (Жишээ: 99112345)) оруулна уу.' };
    const users = readUsers();
    const u = users[phone];
    if (!u || u.hash !== simpleHash(password, u.salt)) {
      return { ok: false, error: 'Утасны дугаар эсвэл нууц үг буруу байна.' };
    }
    writeSession({ phone, at: Date.now() });
    migrateLegacyData(phone); // carry anonymous progress/access into this account
    setUser({ phone, grade: u.grade });
    return { ok: true };
  }, []);

  const signup = useCallback((phoneInput, password, grade) => {
    const phone = normalizePhone(phoneInput);
    if (!isValidPhone(phone)) return { ok: false, error: 'Утасны дугаар буруу байна. 8 оронтай (Жишээ: 99112345) оруулна уу.' };
    if (typeof password !== 'string' || password.length < 4) return { ok: false, error: 'Нууц үг дор хаяж 4 тэмдэгт байх ёстой.' };
    const g = Number(grade);
    if (![9, 10, 11, 12].includes(g)) return { ok: false, error: 'Ангиа сонгоно уу (9–12).' };

    const users = readUsers();
    if (users[phone]) return { ok: false, error: 'Энэ дугаараар бүртгэлтэй байна. Нэвтэрч орно уу.' };

    const salt = Math.random().toString(36).slice(2, 10);
    users[phone] = { phone, salt, hash: simpleHash(password, salt), grade: g, createdAt: Date.now() };
    writeUsers(users);
    writeSession({ phone, at: Date.now() });
    migrateLegacyData(phone); // carry anonymous progress/access into this account
    setUser({ phone, grade: g });
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    writeSession(null);
    setUser(null);
  }, []);

  return <AuthCtx.Provider value={{ user, ready, login, signup, logout }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
