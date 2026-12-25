import { NextResponse } from 'next/server';
import { requireRole, grantMembership } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// GET /api/admin/payments — payment + manual grant history. Admin+ only.
export async function GET(req) {
  try {
    await requireRole('admin');
    const {
      searchParams
    } = new URL(req.url);
    const status = searchParams.get('status') || 'all';
    let sql = `
      SELECT p.id, p.user_id, p.plan_id, p.amount, p.method, p.ref, p.status, p.created_at, p.reviewed_at,
             u.phone, u.full_name, pl.name AS plan_name, rev.phone AS reviewer_phone
      FROM payments p
      JOIN users u ON u.id = p.user_id
      LEFT JOIN plans pl ON pl.id = p.plan_id
      LEFT JOIN users rev ON rev.id = p.reviewed_by`;
    const args = [];
    if (status !== 'all') {
      sql += ' WHERE p.status=?';
      args.push(status);
    }
    sql += ' ORDER BY p.id DESC LIMIT 200';
    return NextResponse.json({
      payments: await db.prepare(sql).all(...args)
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

// PATCH /api/admin/payments — verify (approve/reject) a pending payment.
// Approving activates the plan on the payer's account (grantMembership),
// and everything is audit-logged.
export async function PATCH(req) {
  try {
    const actor = await requireRole('admin');
    const b = await req.json();
    const payment = await db.prepare('SELECT * FROM payments WHERE id=?').get(Number(b.paymentId));
    if (!payment) return NextResponse.json({
      error: 'Гүйлгээ олдсонгүй.'
    }, {
      status: 404
    });
    if (payment.status !== 'pending') return NextResponse.json({
      error: 'Энэ гүйлгээг аль хэдийн шалгасан байна.'
    }, {
      status: 409
    });
    if (b.action === 'approve') {
      await db.prepare("UPDATE payments SET status='approved', reviewed_by=?, reviewed_at=? WHERE id=?").run(actor.id, now(), payment.id);
      const expiresAt = await grantMembership(payment.user_id, payment.plan_id, 'purchase', actor);
      await audit(actor, 'payment.approve', 'payment', payment.id, {
        user: payment.user_id,
        plan: payment.plan_id,
        amount: payment.amount
      });
      return NextResponse.json({
        ok: true,
        expiresAt
      });
    }
    if (b.action === 'reject') {
      await db.prepare("UPDATE payments SET status='rejected', reviewed_by=?, reviewed_at=? WHERE id=?").run(actor.id, now(), payment.id);
      await audit(actor, 'payment.reject', 'payment', payment.id, {
        user: payment.user_id,
        reason: b.reason || null
      });
      return NextResponse.json({
        ok: true
      });
    }
    return NextResponse.json({
      error: 'Үйлдэл олдсонгүй.'
    }, {
      status: 400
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
