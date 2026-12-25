import { NextResponse } from 'next/server';
import { requireUser, grantMembership } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// POST /api/payments — student reports a bank transfer for a plan.
// Creates a PENDING payment; an admin verifies it, which activates the plan.
// Payment verification is manual (bank transfer): no provider API credentials
// exist, so nothing is auto-approved. Status can be polled via /api/payments.
export async function POST(req) {
  try {
    const user = await requireUser();
    const b = await req.json();
    const plan = await db.prepare('SELECT * FROM plans WHERE id=? AND active=1').get(b.planId);
    if (!plan || plan.id === 'free') return NextResponse.json({
      error: 'Багц олдсонгүй.'
    }, {
      status: 400
    });
    const ref = String(b.ref || '').trim().slice(0, 60);
    if (!ref) return NextResponse.json({
      error: 'Гүйлгээний утгаа оруулна уу.'
    }, {
      status: 400
    });

    // One pending application per plan at a time.
    const dupe = await db.prepare("SELECT id FROM payments WHERE user_id=? AND plan_id=? AND status='pending'").get(user.id, plan.id);
    if (dupe) return NextResponse.json({
      error: 'Энэ багцад хүлээгдэж буй гүйлгээ бүртгэлтэй байна.'
    }, {
      status: 409
    });
    await db.prepare('INSERT INTO payments(user_id,plan_id,amount,method,ref,status,created_at) VALUES(?,?,?,?,?,?,?)').run(user.id, plan.id, plan.price, 'bank_transfer', ref, 'pending', now());
    await audit(user, 'payment.report', 'user', user.id, {
      plan: plan.id,
      amount: plan.price,
      ref
    });
    return NextResponse.json({
      ok: true,
      message: 'Хүлээн авлаа. Төлбөр шалгагдсаны дараа эрх идэвхжинэ.'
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

// GET /api/payments — the student's own payment history.
export async function GET() {
  try {
    const user = await requireUser();
    const rows = await db.prepare(`
      SELECT p.id, p.plan_id, p.amount, p.method, p.ref, p.status, p.created_at, p.reviewed_at,
             pl.name AS plan_name
      FROM payments p LEFT JOIN plans pl ON pl.id = p.plan_id
      WHERE p.user_id=? ORDER BY p.id DESC LIMIT 20`).all(user.id);
    return NextResponse.json({
      payments: rows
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
