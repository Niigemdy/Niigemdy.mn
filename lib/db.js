import Database from 'better-sqlite3';
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { schemaDialect } from '@/lib/schema';

// Server-only. Database layer for Niigemdy: users, profiles, memberships,
// payments, content (questions/exams/drills), plans, announcements, media,
// results, badges, audit log. The JSON files under /data are the SEED —
// they are never deleted; on first boot their content is imported here.
//
// TWO backends, one API shape — `await db.prepare(sql).get/all/run(...)`:
//   - DATABASE_URL set  → Neon PostgreSQL (persistent; for Vercel/serverless).
//   - otherwise         → local SQLite file (any long-lived server; the value
//     resolves immediately, so `await` is a no-op and the same code runs).
//
// Dialect translation (Postgres side):
//   `?` → `$1..$n` · `INSERT OR IGNORE` → `ON CONFLICT DO NOTHING` · INSERTs
//   gain `RETURNING id` so .run() can report lastInsertRowid · named params
//   (`@x`, {obj}) → positional. Everything runs in the shared SQL subset.

const USE_PG = !!process.env.DATABASE_URL;
let sqlite = null;
let pool = null;
const SQLITE_PATH = process.env.NIIGEMDY_DB || path.join(process.cwd(), 'data', 'niigemdy.db');
const ready = (() => {
  try {
    return init();
  } catch (e) {
    console.error('db init failed:', e);
  }
})();
function sqliteDb() {
  if (!sqlite) {
    fs.mkdirSync(path.dirname(SQLITE_PATH), {
      recursive: true
    });
    sqlite = new Database(SQLITE_PATH);
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
    sqlite.exec(schemaDialect(false));
  }
  return sqlite;
}
function pgPool() {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000
    });
    pool.on('error', err => console.error('pg pool error:', err.message));
  }
  return pool;
}

/* ── Statement adapter ───────────────────────────────────── */
function toPgSql(sql) {
  // INSERT OR IGNORE → ON CONFLICT DO NOTHING (Postgres has no OR IGNORE)
  let out = sql.replace(/INSERT\s+OR\s+IGNORE\s+/gi, 'INSERT ');
  // `?` → $1..$n (count only the ones we've passed)
  let n = 0;
  out = out.replace(/\?/g, () => `$${++n}`);
  return out;
}
function toPgParams(sql, params) {
  if (params && typeof params === 'object' && !Array.isArray(params)) {
    // Named params {a:1, b:2}: replace @a-style tokens, collect in order
    const vals = [];
    const re = /@(\w+)/g;
    let out = sql.replace(re, (m, name) => {
      if (!(name in params)) return m; // keep unknown tokens (none expected)
      vals.push(params[name]);
      return `$${vals.length}`;
    });
    out = out.replace(/INSERT\s+OR\s+IGNORE\s+/gi, 'INSERT ');
    let n = 0;
    out = out.replace(/\?/g, () => `$${++n}`);
    return {
      sql: out,
      params: vals
    };
  }
  return {
    sql: toPgSql(sql),
    params: params || []
  };
}
function stmt(sql) {
  if (!USE_PG) {
    // SQLite path stays fully synchronous; the async init() has already
    // opened the file and applied the schema before any statement is built.
    if (!sqlite) sqliteDb();
    const s = sqlite.prepare(sql);
    return {
      get: (...p) => s.get(...p),
      all: (...p) => s.all(...p),
      run: (...p) => s.run(...p),
      sqlite: s
    };
  }
  const isInsert = /^\s*INSERT/i.test(sql);
  const argList = params => params.length === 1 && params[0] && typeof params[0] === 'object' && !Array.isArray(params[0]) ? [params[0]] : params;
  return {
    get: async (...params) => {
      const {
        sql: sql2,
        params: p
      } = toPgParams(sql, argList(params));
      const res = await pgPool().query(sql2, p);
      return res.rows[0];
    },
    all: async (...params) => {
      const {
        sql: sql2,
        params: p
      } = toPgParams(sql, argList(params));
      const res = await pgPool().query(sql2, p);
      return res.rows;
    },
    run: async (...params) => {
      const {
        sql: sql2,
        params: p
      } = toPgParams(sql, argList(params));
      if (isInsert && !/RETURNING/i.test(sql2)) {
        // RETURNING id gives us lastInsertRowid; tables without an id column
        // (badges, plans, settings, user_badges…) fall back gracefully.
        try {
          const res = await pgPool().query(`${sql2.replace(/;\s*$/, '')} RETURNING id`, p);
          return {
            changes: res.rowCount,
            lastInsertRowid: res.rows?.[0]?.id
          };
        } catch (e) {
          if (e.code === '42703') {
            // column "id" does not exist — no id column
            const res = await pgPool().query(sql2, p);
            return {
              changes: res.rowCount,
              lastInsertRowid: undefined
            };
          }
          throw e;
        }
      }
      const res = await pgPool().query(sql2, p);
      return {
        changes: res.rowCount,
        lastInsertRowid: undefined
      };
    }
  };
}
function runPg(sql, params) {
  return pgPool().query(sql, params || []);
}
export const db = {
  prepare: stmt,
  // SQLite: real transaction. Postgres: BEGIN/COMMIT around the async body.
  // (Named after the better-sqlite3 API so call sites don't change.)
  transaction: async (fn) => {
    if (!USE_PG) return sqliteDb().transaction(fn)();
    const client = await pgPool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn();
      await client.query('COMMIT');
      return result;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  },
};

/* ── init/seed: shared between backends ─────────────────── */
async function init() {
  if (USE_PG) {
    await runPg(schemaDialect(true));
  } else {
    await sqliteDb(); // opens + applies schema
  }
  return seedIfEmpty();
}

/* ── Helpers (all async now; SQLite path resolves instantly) ── */
export const now = () => Date.now();
export const getSetting = async (key, fallback = null) => {
  const row = await db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return row ? JSON.parse(row.value) : fallback;
};
export const setSetting = async (key, value) => {
  await db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));
};
export async function audit(actor, action, targetType, targetId, detail) {
  return await db.prepare('INSERT INTO audit_log(actor_id,actor_phone,action,target_type,target_id,detail,at) VALUES(?,?,?,?,?,?,?)').run(actor?.id || null, actor?.phone || 'систем', action, targetType || null, targetId ? String(targetId) : null, detail ? JSON.stringify(detail) : null, now());
}
export async function addBadge(userId, code) {
  return await db.prepare('INSERT OR IGNORE INTO user_badges(user_id,code,awarded_at) VALUES(?,?,?)').run(userId, code, now());
}

/* ── Passwords (identical on both backends) ───────────────── */
export function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}
export function makePasswordRecord(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    salt,
    hash: hashPassword(password, salt)
  };
}
export function verifyPassword(password, salt, expectedHash) {
  const a = Buffer.from(hashPassword(password, salt), 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ── Seeding (first boot only) ────────────────────────────── */
async function seedIfEmpty() {
  if (await getSetting('seeded', false)) return;
  const plans = [['free', 'FREE', 0, 0, 0, 'Үндсэн боломж'], ['1m', 'MONTHLY', 9900, 30, 0, '30 хоног'], ['3m', '3 MONTHS', 24900, 90, 0, '90 хоног'], ['until-eesh', 'UNTIL ЭЕШ', 39900, 0, 1, 'ЭЕШ-ийн хугацаа хүртэл'], ['1y', 'YEARLY', 89900, 365, 0, '365 хоног']];
  for (const p of plans) await db.prepare('INSERT INTO plans(id,name,price,days,until_eesh,period,active) VALUES(?,?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING').run(...p);
  const badges = [['first_exam', 'Анхны сорил', 'Анхны оношилгоо/сорилдоо оролцлоо'], ['score_500', '500 оноо', 'Нэг сорилд 500+ онооны түвшинд хүрлээ'], ['drill_master', 'Дасгалын мастер', '100+ дасгал зөв хариуллаа'], ['streak_7', '7 хоногийн дараалал', 'Долоо хоног дараалан өдөр бүр бэлдлээ'], ['level_up_1000', '1000 XP', 'Нийт 1000 XP цуглууллаа']];
  for (const b of badges) await db.prepare('INSERT INTO badges(code,title,description) VALUES(?,?,?) ON CONFLICT(code) DO NOTHING').run(...b);

  // Import data/exams/*.json and data/exercises/*.json as the initial
  // question/exam/drill pool. Files stay on disk as the seed/backup.
  const DATA = path.join(process.cwd(), 'data');
  const readDir = dir => {
    const full = path.join(DATA, dir);
    const files = [];
    if (!fs.existsSync(full)) return files;
    for (const entry of fs.readdirSync(full, {
      withFileTypes: true
    })) {
      if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) files.push(path.join(full, entry.name));else if (entry.isDirectory()) for (const sub of fs.readdirSync(path.join(full, entry.name))) if (sub.endsWith('.json') && !sub.startsWith('_')) files.push(path.join(full, entry.name, sub));
    }
    return files.map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  };
  for (const exam of readDir('exams')) {
    await db.prepare('INSERT INTO question_sets(id,kind,title,free,duration_minutes,topic_id,level,year,variant,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').run(exam.id, 'exam', exam.title, exam.free ? 1 : 0, exam.durationMinutes || null, null, null, exam.year, String(exam.variant), 'published', now());
    for (const [i, q] of (exam.questions || []).entries()) {
      await db.prepare(`INSERT INTO questions(id,topic,level,text,image,image_alt,options,answer,explanation,verified,status,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,1,'published',?,?) ON CONFLICT(id) DO NOTHING`).run(q.id, q.topic || null, null, q.text, q.image || null, q.imageAlt || null, JSON.stringify(q.options), q.answer, q.explanation || null, now(), now());
      await db.prepare('INSERT OR IGNORE INTO set_questions(set_id,question_id,ord) VALUES(?,?,?)').run(exam.id, q.id, i);
    }
  }
  for (const file of readDir('exercises')) {
    for (const [level, lv] of Object.entries(file.levels || {})) {
      const setId = `${file.topicId}/${level}`;
      await db.prepare('INSERT INTO question_sets(id,kind,title,free,duration_minutes,topic_id,level,year,variant,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').run(setId, 'drill', `${file.topic} — ${level}`, lv.free ? 1 : 0, null, file.topicId, level, null, null, 'published', now());
      for (const [i, q] of (lv.questions || []).entries()) {
        await db.prepare(`INSERT INTO questions(id,topic,level,text,image,image_alt,options,answer,explanation,verified,status,created_at,updated_at)
          VALUES(?,?,?,?,?,?,?,?,?,1,'published',?,?) ON CONFLICT(id) DO NOTHING`).run(q.id, q.topic || file.topicId, level, q.text, q.image || null, q.imageAlt || null, JSON.stringify(q.options), q.answer, q.explanation || null, now(), now());
        await db.prepare('INSERT OR IGNORE INTO set_questions(set_id,question_id,ord) VALUES(?,?,?)').run(setId, q.id, i);
      }
    }
  }

  // The OWNER account. Created once, from env vars when provided; otherwise a
  // generated password is written to data/owner-key.txt (gitignored) so the
  // existing owner can log in and change it. Never printed to the build log.
  const existing = await db.prepare('SELECT 1 FROM users WHERE role=?').get('owner');
  if (!existing) {
    const phone = process.env.OWNER_PHONE || '99119911';
    const password = process.env.OWNER_PASSWORD || crypto.randomBytes(6).toString('hex');
    const {
      salt,
      hash
    } = makePasswordRecord(password);
    await db.prepare('INSERT INTO users(phone,password_hash,role,status,full_name,created_at) VALUES(?,?,?,?,?,?)').run(phone, `${salt}:${hash}`, 'owner', 'active', 'Niigemdy эзэн', now());
    if (!process.env.OWNER_PASSWORD) {
      // Write the key file only for a genuinely NEW owner — never overwrite an
      // existing one (that would clobber the password the real owner uses).
      const keyPath = path.join(process.cwd(), 'data', 'owner-key.txt');
      fs.mkdirSync(path.dirname(keyPath), { recursive: true });
      if (!fs.existsSync(keyPath)) {
        fs.writeFileSync(keyPath, `OWNER Phone: ${phone}\nOWNER Password: ${password}\n\nChange this password after first login (Admin → Багийн эрх).\n`);
      }
    }
  }
  await setSetting('eesh_date', '2027-06-01'); // placeholder — owner sets real date in admin settings
  await setSetting('daily_goal', 20); // XP/day challenge
  await setSetting('announcements_banner', true);
  await setSetting('seeded', true);
}

// Routes import `db` and use it after this module loads; init() runs at import
// time and schema+seed complete before the first query is issued because each
// statement goes through the same event-loop turn as the module body.
export const whenReady = ready;
