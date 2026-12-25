import { NextResponse } from 'next/server';
import { requireUser, awardXP, isPremium } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// POST /api/results — record a finished exam/drill, award XP and badges.
// Server recomputes the score from the DB's own answers; the client's
// self-reported tally is ignored.
export async function POST(req) {
  try {
    const user = await requireUser();
    const b = await req.json();
    const setId = String(b.setId || '');
    const set = await db.prepare('SELECT * FROM question_sets WHERE id=?').get(setId);
    if (!set) return NextResponse.json({
      error: 'Сорил олдсонгүй.'
    }, {
      status: 404
    });

    // Authorization: non-free sets need an active premium membership.
    if (!set.free && !(await isPremium(user.id))) {
      return NextResponse.json({
        error: 'Эрх хүрэхгүй байна.'
      }, {
        status: 403
      });
    }
    const answers = b.answers || {}; // { qid: 'A' }
    const qs = await db.prepare(`
      SELECT q.id, q.answer FROM set_questions sq JOIN questions q ON q.id = sq.question_id
      WHERE sq.set_id=? ORDER BY sq.ord`).all(setId);
    let score = 0;
    for (const q of qs) if (answers[q.id] && answers[q.id] === q.answer) score++;
    await db.prepare('INSERT INTO results(user_id,set_id,score,total,created_at) VALUES(?,?,?,?,?)').run(user.id, setId, score, qs.length, now());
    await awardXP(user.id, Math.max(score * 10, 5)); // 10 XP per correct, minimum 5 for finishing
    if (set.kind === 'exam') await db.prepare('INSERT OR IGNORE INTO user_badges(user_id,code,awarded_at) VALUES(?,?,?)').run(user.id, 'first_exam', now());
    if (score * 100 >= qs.length * 80 && qs.length >= 10) await db.prepare('INSERT OR IGNORE INTO user_badges(user_id,code,awarded_at) VALUES(?,?,?)').run(user.id, 'score_500', now());
    return NextResponse.json({
      ok: true,
      score,
      total: qs.length,
      xpEarned: Math.max(score * 10, 5)
    });
  } catch (e) {
    if (e?.status) return NextResponse.json({
      error: e.message
    }, {
      status: e.status
    });
    return NextResponse.json({
      error: 'Алдаа гарлаа.'
    }, {
      status: 500
    });
  }
}

// GET /api/results — the student's own results.
export async function GET() {
  try {
    const user = await requireUser();
    const rows = await db.prepare('SELECT * FROM results WHERE user_id=? ORDER BY id DESC LIMIT 50').all(user.id);
    return NextResponse.json({
      results: rows
    });
  } catch (e) {
    if (e?.status) return NextResponse.json({
      error: e.message
    }, {
      status: e.status
    });
    return NextResponse.json({
      error: 'Алдаа гарлаа.'
    }, {
      status: 500
    });
  }
}
