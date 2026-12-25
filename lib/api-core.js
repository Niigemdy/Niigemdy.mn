import { cookies } from 'next/headers';
import crypto from 'node:crypto';
import { db, now, audit, hashPassword, verifyPassword, getSetting } from '@/lib/db';

// Server-only: sessions + account/membership core used by all API routes.

export const SESSION_COOKIE = 'niigemdy_session';
const SESSION_DAYS = 30;

/* ── Sessions ──────────────────────────────────────────── */
export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES(?,?,?,?)')
    .run(token, userId, now(), now() + SESSION_DAYS * 86400000);
  return token;
}

export function destroySession(token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token=?').run(token);
}

export function setSessionCookie(token) {
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: SESSION_DAYS * 86400,
    secure: process.env.NODE_ENV === 'production',
  });
}

export function clearSessionCookie() {
  cookies().set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

export function currentUser() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db.prepare(`
    SELECT s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ?`).get(token);
  if (!row || row.expires_at < now() || row.status !== 'active') return null;
  delete row.password_hash;
  delete row.expires_at;
  return row;
}

export function requireUser() {
  const user = currentUser();
  if (!user) throw { status: 401, message: 'Нэвтэрч орно уу.' };
  return user;
}

/* ── RBAC ─────────────────────────────────────────────── */
const ROLE_LEVEL = { student: 0, editor: 1, admin: 2, owner: 3 };
export const can = (user, role) => user && ROLE_LEVEL[user.role] >= ROLE_LEVEL[role];

export function requireRole(role) {
  const user = requireUser();
  if (!can(user, role)) throw { status: 403, message: 'Энэ үйлдэлд таны эрх хүрэхгүй.' };
  return user;
}

/* ── Memberships ──────────────────────────────────────── */
// A user's ACTIVE membership: latest active row, auto-expired lazily.
export function activeMembership(userId) {
  const rows = db.prepare('SELECT * FROM memberships WHERE user_id=? ORDER BY id DESC').all(userId);
  let latest = null;
  for (const m of rows) {
    if (m.status === 'active') {
      if (m.expires_at <= now()) {
        db.prepare("UPDATE memberships SET status='expired' WHERE id=?").run(m.id);
        m.status = 'expired';
      }
      if (!latest) latest = m;
    }
    if (m.status === 'active') break;
  }
  const active = latest && latest.status === 'active' ? latest : null;
  const plan = active ? db.prepare('SELECT * FROM plans WHERE id=?').get(active.plan_id) : null;
  return active ? { ...active, planName: plan?.name || active.plan_id, price: plan?.price || 0 } : null;
}

export function isPremium(userId) {
  const m = activeMembership(userId);
  return !!m && m.plan_id !== 'free';
}

export function grantMembership(userId, planId, source, actor) {
  const plan = db.prepare('SELECT * FROM plans WHERE id=?').get(planId);
  if (!plan) throw { status: 400, message: 'Багц олдсонгүй.' };

  // UNTIL ЭЕШ plans end at the configured exam date (23:59 that day).
  let expiresAt;
  if (plan.until_eesh) {
    const eesh = getSetting('eesh_date', null);
    if (!eesh) throw { status: 400, message: 'ЭЕШ-ийн огноо тохируулаагүй байна.' };
    expiresAt = new Date(`${eesh}T23:59:59+08:00`).getTime();
    if (expiresAt <= now()) throw { status: 400, message: 'ЭЕШ-ийн огноо өнгөрсөн байна.' };
  } else {
    const cur = activeMembership(userId);
    // Renewal stacks on remaining time; upgrades stack from today.
    expiresAt = (cur ? cur.expires_at : now()) + plan.days * 86400000;
  }
  db.prepare('INSERT INTO memberships(user_id,plan_id,started_at,expires_at,status,source,created_at) VALUES(?,?,?,?,?, ?,?)')
    .run(userId, planId, now(), expiresAt, 'active', source, now());
  audit(actor || { id: userId, phone: 'систем' }, source === 'admin_grant' ? 'membership.grant' : 'membership.activate', 'user', userId, { plan: planId, expiresAt });
  return expiresAt;
}

/* ── XP / badges ─────────────────────────────────────── */
export function awardXP(userId, amount) {
  db.prepare('UPDATE users SET xp = xp + ? WHERE id=?').run(amount, userId);
  const { xp } = db.prepare('SELECT xp FROM users WHERE id=?').get(userId);
  if (xp >= 1000) db.prepare('INSERT OR IGNORE INTO user_badges(user_id,code,awarded_at) VALUES(?,?,?)').run(userId, 'level_up_1000', now());
}

/* ── Login rate limiting (brute-force protection) ─────── */
// Sliding window in SQLite: max 5 failed attempts per (phone, IP) within 15 min.
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILS = 5;
let loginLimiterTable = null;
function limiter() {
  if (!loginLimiterTable) {
    db.prepare(`CREATE TABLE IF NOT EXISTS login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL,
      at INTEGER NOT NULL
    )`).run();
    db.prepare('CREATE INDEX IF NOT EXISTS idx_login_attempts_key ON login_attempts(key, at)').run();
    loginLimiterTable = true;
  }
  return true;
}
export function loginBlocked(key) {
  limiter();
  db.prepare('DELETE FROM login_attempts WHERE at < ?').run(now() - LOGIN_WINDOW_MS);
  const fails = db.prepare('SELECT COUNT(*) c FROM login_attempts WHERE key=? AND at > ?').get(key, now() - LOGIN_WINDOW_MS).c;
  return fails >= LOGIN_MAX_FAILS;
}
export function loginFailed(key) {
  limiter();
  db.prepare('INSERT INTO login_attempts(key,at) VALUES(?,?)').run(key, now());
}
export function loginReset(key) {
  limiter();
  db.prepare('DELETE FROM login_attempts WHERE key=?').run(key);
}

/* ── Accounts ────────────────────────────────────────── */
export function publicUser(u) {
  return {
    id: u.id, phone: u.phone, role: u.role, fullName: u.full_name, email: u.email,
    school: u.school, grade: u.grade, targetScore: u.target_score, avatar: u.avatar,
    xp: u.xp, createdAt: u.created_at,
  };
}

export function accountPayload(u) {
  const m = activeMembership(u.id);
  return {
    user: publicUser(u),
    membership: m
      ? { plan: m.plan_id, planName: m.planName, status: m.status, startedAt: m.started_at, expiresAt: m.expires_at, premium: m.plan_id !== 'free' }
      : { plan: 'free', planName: 'FREE', status: 'active', premium: false },
  };
}

export function findUserByPhone(phone) {
  return db.prepare('SELECT * FROM users WHERE phone=?').get(phone) || null;
}

export function createUser({ phone, password, grade, fullName, role = 'student' }) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  const info = db.prepare('INSERT INTO users(phone,password_hash,role,status,grade,full_name,created_at,last_login_at) VALUES(?,?,?,?,?,?,?,?)')
    .run(phone, `${salt}:${hash}`, role, 'active', grade || null, fullName || null, now(), now());
  return db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
}

export function checkPassword(user, password) {
  const [salt, hash] = (user.password_hash || '').split(':');
  return verifyPassword(password, salt, hash);
}

export const validatePhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  const prefixOk = ['50','53','55','66','70','75','76','77','78','79','88','89','90','91','92','93','94','95','96','99'].includes(digits.slice(0, 2));
  return /^\d{8}$/.test(digits) && prefixOk ? digits : null;
};
