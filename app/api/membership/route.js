import { NextResponse } from 'next/server';
import { requireUser, accountPayload } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// GET /api/membership — current plan + history for the logged-in student.
export async function GET() {
  try {
    const user = await requireUser();
    const history = await db.prepare(`
      SELECT m.*, p.name AS plan_name FROM memberships m LEFT JOIN plans p ON p.id = m.plan_id
      WHERE m.user_id = ? ORDER BY m.id DESC LIMIT 20`).all(user.id);
    return NextResponse.json({
      ...(await accountPayload(user)),
      history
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
