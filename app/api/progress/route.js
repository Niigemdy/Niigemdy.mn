import { NextResponse } from 'next/server';
import { requireUser, isPremium } from '@/lib/api-core';
import { db, now } from '@/lib/db';

// Drill progress: per-question answered state, stored in the DB per user.
// GET    /api/progress → { progress: { "topic/LEVEL": { done: { qid: { a, ok } } } } }
// POST   /api/progress { setKey, questionId, answer, ok }
// DELETE /api/progress?set=topic/LEVEL

export async function GET() {
  try {
    const user = await requireUser();
    // Progress is per-user in results-like rows; simplest faithful mapping is
    // a dedicated table-free approach: store per set answers as JSON rows.
    const rows = await db.prepare('SELECT set_key, question_id, answer, ok FROM drill_answers WHERE user_id=?').all(user.id);
    const progress = {};
    for (const r of rows) {
      (progress[r.set_key] = progress[r.set_key] || {
        done: {}
      }).done[r.question_id] = {
        a: r.answer,
        ok: r.ok
      };
    }
    return NextResponse.json({
      progress
    });
  } catch (e) {
    if (e?.status) return NextResponse.json({
      error: e.message
    }, {
      status: e.status
    });
    return NextResponse.json({
      progress: {}
    });
  }
}
export async function POST(req) {
  try {
    const user = await requireUser();
    const b = await req.json();
    const setKey = String(b.setKey || '');
    const questionId = String(b.questionId || '');
    if (!setKey || !questionId) return NextResponse.json({
      error: 'Мэдээлэл дутуу байна.'
    }, {
      status: 400
    });

    // Authorization: recording answers on a premium set requires membership.
    const set = await db.prepare('SELECT * FROM question_sets WHERE id=?').get(setKey);
    if (set && !set.free && !(await isPremium(user.id))) {
      return NextResponse.json({
        error: 'Эрх хүрэхгүй байна.'
      }, {
        status: 403
      });
    }
    await db.prepare(`INSERT INTO drill_answers(user_id,set_key,question_id,answer,ok,at) VALUES(?,?,?,?,?,?)
      ON CONFLICT(user_id,set_key,question_id) DO UPDATE SET answer=excluded.answer, ok=excluded.ok, at=excluded.at`).run(user.id, setKey, questionId, String(b.answer || ''), b.ok ? 1 : 0, now());
    return NextResponse.json({
      ok: true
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
export async function DELETE(req) {
  try {
    const user = await requireUser();
    const setKey = new URL(req.url).searchParams.get('set') || '';
    if (!setKey) return NextResponse.json({
      error: 'Сэдэв заагдана уу.'
    }, {
      status: 400
    });
    await db.prepare('DELETE FROM drill_answers WHERE user_id=? AND set_key=?').run(user.id, setKey);
    return NextResponse.json({
      ok: true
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
