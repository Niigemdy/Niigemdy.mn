import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/api-core';
import { db } from '@/lib/db';

// GET /api/badges — the logged-in student's badges.
export async function GET() {
  try {
    const user = await requireUser();
    const rows = await db.prepare(`
      SELECT b.code, b.title, b.description, 1 AS awarded
      FROM user_badges ub JOIN badges b ON b.code = ub.code WHERE ub.user_id=?
      UNION ALL
      SELECT code, title, description, 0 AS awarded FROM badges
      WHERE code NOT IN (SELECT code FROM user_badges WHERE user_id=?)`).all(user.id, user.id);
    return NextResponse.json(rows);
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
