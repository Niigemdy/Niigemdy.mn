import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// Plan management: list + update price/duration/period/active. Admin+ only.
// (The 5 seeded plans keep their ids; the public pricing page reads from here.)

export async function GET() {
  try {
    await requireRole('admin');
    return NextResponse.json({
      plans: await db.prepare('SELECT * FROM plans ORDER BY price').all()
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
export async function PATCH(req) {
  try {
    const actor = await requireRole('admin');
    const b = await req.json();
    const plan = await db.prepare('SELECT * FROM plans WHERE id=?').get(String(b.id || ''));
    if (!plan) return NextResponse.json({
      error: 'Багц олдсонгүй.'
    }, {
      status: 404
    });
    const patch = {};
    if (b.price !== undefined) patch.price = Math.max(0, Number(b.price) || 0);
    if (b.days !== undefined) patch.days = Math.max(0, Number(b.days) || 0);
    if (b.name !== undefined) patch.name = String(b.name).trim().slice(0, 40);
    if (b.period !== undefined) patch.period = String(b.period).trim().slice(0, 60) || null;
    if (b.active !== undefined) patch.active = b.active ? 1 : 0;
    const keys = Object.keys(patch);
    if (keys.length) {
      await db.prepare(`UPDATE plans SET ${keys.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...keys.map(k => patch[k]), plan.id);
    }
    await audit(actor, 'plan.update', 'plan', plan.id, patch);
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
