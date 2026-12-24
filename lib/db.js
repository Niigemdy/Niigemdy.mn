import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Server-only. SQLite database for Niigemdy: users, profiles, memberships,
// payments, content (questions/exams/drills), plans, announcements, media,
// results, badges, audit log. The JSON files under /data are the SEED —
// they are never deleted; on first boot their content is imported here.
// Swap this module for a hosted DB later without touching the APIs.

const DB_PATH = process.env.NIIGEMDY_DB || path.join(process.cwd(), 'data', 'niigemdy.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/* ── Schema ─────────────────────────────────────────────── */
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',      -- student | editor | admin | owner
  status TEXT NOT NULL DEFAULT 'active',      -- active | suspended
  full_name TEXT, email TEXT, school TEXT,
  grade INTEGER, target_score INTEGER,
  avatar TEXT,                                -- small data-URL, capped at save time
  xp INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_login_at INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,                        -- free | 1m | 3m | until-eesh | 1y
  name TEXT NOT NULL, price INTEGER NOT NULL, days INTEGER NOT NULL,
  until_eesh INTEGER NOT NULL DEFAULT 0, period TEXT, active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  plan_id TEXT NOT NULL REFERENCES plans(id),
  started_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',     -- active | expired | revoked
  source TEXT NOT NULL,                     -- purchase | admin_grant
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memb_user ON memberships(user_id);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  plan_id TEXT NOT NULL, amount INTEGER NOT NULL,
  method TEXT NOT NULL DEFAULT 'bank_transfer',
  ref TEXT,                                   -- гүйлгээний утга / дугаар
  status TEXT NOT NULL DEFAULT 'pending',    -- pending | approved | rejected
  reviewed_by INTEGER REFERENCES users(id), reviewed_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS question_sets (   -- exams + drills
  id TEXT PRIMARY KEY,                        -- exam id or topic/LEVEL for drills
  kind TEXT NOT NULL,                         -- exam | drill
  title TEXT NOT NULL,
  free INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER,
  topic_id TEXT, level TEXT,                  -- drills only
  year INTEGER, variant TEXT,                 -- exams only
  status TEXT NOT NULL DEFAULT 'published',  -- published | draft
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  topic TEXT, level TEXT,
  text TEXT NOT NULL, image TEXT, image_alt TEXT,
  options TEXT NOT NULL,                     -- JSON array
  answer TEXT NOT NULL, explanation TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',  -- published | draft | hidden
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS set_questions (
  set_id TEXT NOT NULL REFERENCES question_sets(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  ord INTEGER NOT NULL,
  PRIMARY KEY (set_id, question_id)
);

CREATE TABLE IF NOT EXISTS results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  set_id TEXT NOT NULL, score INTEGER NOT NULL, total INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_results_user ON results(user_id);

CREATE TABLE IF NOT EXISTS badges (
  code TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS user_badges (
  user_id INTEGER NOT NULL REFERENCES users(id),
  code TEXT NOT NULL REFERENCES badges(code),
  awarded_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, code)
);

CREATE TABLE IF NOT EXISTS drill_answers (
  user_id INTEGER NOT NULL REFERENCES users(id),
  set_key TEXT NOT NULL,
  question_id TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  ok INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, set_key, question_id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL, body TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'all',       -- all | free | premium
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS media (            -- video lessons / PDFs
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,                        -- video | pdf
  title TEXT NOT NULL, url TEXT NOT NULL, topic TEXT,
  published INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY, value TEXT NOT NULL   -- JSON-encoded
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id), actor_phone TEXT,
  action TEXT NOT NULL, target_type TEXT, target_id TEXT,
  detail TEXT,                                -- JSON
  at INTEGER NOT NULL
);
`);

/* ── Helpers ────────────────────────────────────────────── */
export const now = () => Date.now();
export const getSetting = (key, fallback = null) => {
  const row = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return row ? JSON.parse(row.value) : fallback;
};
export const setSetting = (key, value) =>
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));

export function audit(actor, action, targetType, targetId, detail) {
  db.prepare('INSERT INTO audit_log(actor_id,actor_phone,action,target_type,target_id,detail,at) VALUES(?,?,?,?,?,?,?)')
    .run(actor?.id || null, actor?.phone || 'систем', action, targetType || null, targetId ? String(targetId) : null, detail ? JSON.stringify(detail) : null, now());
}

export function addBadge(userId, code) {
  db.prepare('INSERT OR IGNORE INTO user_badges(user_id,code,awarded_at) VALUES(?,?,?)').run(userId, code, now());
}

/* ── Seeding (first boot only) ────────────────────────────── */
const seeded = getSetting('seeded', false);

export function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}
export function makePasswordRecord(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: hashPassword(password, salt) };
}
export function verifyPassword(password, salt, expectedHash) {
  const a = Buffer.from(hashPassword(password, salt), 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function seedPlans() {
  // Mirrors config/access.js PLANS — the config stays the default; admins can
  // edit prices/durations in the DB afterwards without touching code.
  const plans = [
    ['free', 'FREE', 0, 0, 0, 'Үндсэн боломж'],
    ['1m', 'MONTHLY', 9900, 30, 0, '30 хоног'],
    ['3m', '3 MONTHS', 24900, 90, 0, '90 хоног'],
    ['until-eesh', 'UNTIL ЭЕШ', 39900, 0, 1, 'ЭЕШ-ийн хугацаа хүртэл'],
    ['1y', 'YEARLY', 89900, 365, 0, '365 хоног'],
  ];
  const up = db.prepare('INSERT INTO plans(id,name,price,days,until_eesh,period,active) VALUES(?,?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING');
  for (const p of plans) up.run(...p);
}

function seedBadges() {
  const badges = [
    ['first_exam', 'Анхны сорил', 'Анхны оношилгоо/сорилдоо оролцлоо'],
    ['score_500', '500 оноо', 'Нэг сорилд 500+ онооны түвшинд хүрлээ'],
    ['drill_master', 'Дасгалын мастер', '100+ дасгал зөв хариуллаа'],
    ['streak_7', '7 хоногийн дараалал', 'Долоо хоног дараалан өдөр бүр бэлдлээ'],
    ['level_up_1000', '1000 XP', 'Нийт 1000 XP цуглууллаа'],
  ];
  const up = db.prepare('INSERT INTO badges(code,title,description) VALUES(?,?,?) ON CONFLICT(code) DO NOTHING');
  for (const b of badges) up.run(...b);
}

function seedContent() {
  // Import data/exams/*.json and data/exercises/*.json as the initial
  // question/exam/drill pool. Files stay on disk as the seed/backup.
  const DATA = path.join(process.cwd(), 'data');
  const readDir = (dir) => {
    const full = path.join(DATA, dir);
    const files = [];
    if (!fs.existsSync(full)) return files;
    for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) files.push(path.join(full, entry.name));
      else if (entry.isDirectory()) for (const sub of fs.readdirSync(path.join(full, entry.name))) if (sub.endsWith('.json') && !sub.startsWith('_')) files.push(path.join(full, entry.name, sub));
    }
    return files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  };

  const upQ = db.prepare(`INSERT INTO questions(id,topic,level,text,image,image_alt,options,answer,explanation,verified,status,created_at,updated_at)
    VALUES(@id,@topic,@level,@text,@image,@image_alt,@options,@answer,@explanation,1,'published',@now,@now) ON CONFLICT(id) DO NOTHING`);
  const upSet = db.prepare(`INSERT INTO question_sets(id,kind,title,free,duration_minutes,topic_id,level,year,variant,status,created_at)
    VALUES(?,?,?,?,?,?,?,?,?,'published',?) ON CONFLICT(id) DO NOTHING`);
  const upSQ = db.prepare('INSERT OR IGNORE INTO set_questions(set_id,question_id,ord) VALUES(?,?,?)');

  for (const exam of readDir('exams')) {
    upSet.run(exam.id, 'exam', exam.title, exam.free ? 1 : 0, exam.durationMinutes || null, null, null, exam.year, String(exam.variant), now());
    (exam.questions || []).forEach((q, i) => {
      upQ.run({ id: q.id, topic: q.topic || null, level: null, text: q.text, image: q.image || null, image_alt: q.imageAlt || null, options: JSON.stringify(q.options), answer: q.answer, explanation: q.explanation || null, now: now() });
      upSQ.run(exam.id, q.id, i);
    });
  }
  for (const file of readDir('exercises')) {
    for (const [level, lv] of Object.entries(file.levels || {})) {
      const setId = `${file.topicId}/${level}`;
      upSet.run(setId, 'drill', `${file.topic} — ${level}`, lv.free ? 1 : 0, null, file.topicId, level, null, null, now());
      (lv.questions || []).forEach((q, i) => {
        upQ.run({ id: q.id, topic: q.topic || file.topicId, level, text: q.text, image: q.image || null, image_alt: q.imageAlt || null, options: JSON.stringify(q.options), answer: q.answer, explanation: q.explanation || null, now: now() });
        upSQ.run(setId, q.id, i);
      });
    }
  }
}

function seedOwner() {
  // The OWNER account. Created once, from env vars when provided; otherwise a
  // generated password is written to data/owner-key.txt (gitignored) so the
  // existing owner can log in and change it. Never printed to the build log.
  if (db.prepare('SELECT 1 FROM users WHERE role=?').get('owner')) return;
  const phone = process.env.OWNER_PHONE || '99119911';
  const password = process.env.OWNER_PASSWORD || crypto.randomBytes(6).toString('hex');
  const { salt, hash } = makePasswordRecord(password);
  db.prepare('INSERT INTO users(phone,password_hash,role,status,full_name,created_at) VALUES(?,?,?,?,?,?)')
    .run(phone, `${salt}:${hash}`, 'owner', 'active', 'Niigemdy эзэн', now());
  if (!process.env.OWNER_PASSWORD) {
    fs.writeFileSync(path.join(process.cwd(), 'data', 'owner-key.txt'), `OWNER Phone: ${phone}\nOWNER Password: ${password}\n\nChange this password after first login (Admin → Багийн эрх).\n`);
  }
}

if (!seeded) {
  seedPlans();
  seedBadges();
  seedContent();
  seedOwner();
  setSetting('eesh_date', '2027-06-01');   // placeholder — owner sets real date in admin settings
  setSetting('daily_goal', 20);              // XP/day challenge
  setSetting('announcements_banner', true);
  setSetting('seeded', true);
}
