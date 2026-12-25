import { NextResponse } from 'next/server';
import { requireRole, grantMembership, activeMembership } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// GET /api/admin/students?q=&status= — search/filter, with membership info.
export async function GET(req) {
  try {
    await requireRole('admin');
    const {
      searchParams
    } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim();
    const status = searchParams.get('status') || 'all';
    let sql = `SELECT u.* FROM users u WHERE u.role != 'owner'`;
    const args = [];
    if (q) {
      sql += ` AND (u.phone LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)`;
      args.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (status === 'suspended' || status === 'active') {
      sql += ' AND u.status=?';
      args.push(status);
    }
    if (status === 'premium' || status === 'expired' || status === 'free') {
      sql += ` AND ${status === 'premium' ? "u.id IN (SELECT user_id FROM memberships WHERE plan_id!='free' AND status='active' AND expires_at > ?)" : status === 'expired' ? "u.id IN (SELECT user_id FROM memberships WHERE plan_id!='free' AND (status!='active' OR expires_at <= ?))" : "u.id NOT IN (SELECT user_id FROM memberships WHERE plan_id!='free' AND status='active' AND expires_at > ?)"}`;
      args.push(Date.now());
    }
    sql += ` ORDER BY u.id DESC LIMIT 100`;
    const users = await db.prepare(sql).all(...args);
    const rows = await Promise.all(users.map(async u => {
      const m = await activeMembership(u.id);
      const res = await db.prepare('SELECT COUNT(*) c, COALESCE(SUM(score),0) s FROM results WHERE user_id=?').get(u.id);
      const pending = (await db.prepare("SELECT COUNT(*) c FROM payments WHERE user_id=? AND status='pending'").get(u.id)).c;
      return {
        id: u.id,
        phone: u.phone,
        fullName: u.full_name,
        email: u.email,
        school: u.school,
        grade: u.grade,
        targetScore: u.target_score,
        xp: u.xp,
        role: u.role,
        status: u.status,
        avatar: u.avatar,
        createdAt: u.created_at,
        lastLoginAt: u.last_login_at,
        membership: m ? {
          plan: m.plan_id,
          status: m.status,
          expiresAt: m.expires_at
        } : null,
        examCount: res.c,
        totalScore: res.s,
        pendingPayments: pending
      };
    }));
    return NextResponse.json({
      students: rows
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

// PATCH /api/admin/students — membership & account actions on one student.
//   action: grant | extend | set_expiry | revoke | suspend | reactivate
export async function PATCH(req) {
  try {
    const actor = await requireRole('admin');
    const b = await req.json();
    const userId = Number(b.userId);
    const user = await db.prepare('SELECT * FROM users WHERE id=?').get(userId);
    if (!user) return NextResponse.json({
      error: 'Сурагч олдсонгүй.'
    }, {
      status: 404
    });
    if (user.role === 'owner') return NextResponse.json({
      error: 'Эзэн бүртгэлд өөрчлөлт хийх боломжгүй.'
    }, {
      status: 403
    });
    const action = String(b.action || '');
    if (action === 'grant') {
      const expiresAt = await grantMembership(userId, String(b.planId || ''), 'admin_grant', actor);
      return NextResponse.json({
        ok: true,
        expiresAt
      });
    }
    if (action === 'extend') {
      const days = Math.max(1, Math.min(730, Number(b.days) || 0));
      const cur = await activeMembership(userId);
      if (!cur) return NextResponse.json({
        error: 'Идэвхтэй эрх байхгүй тул grant ашиглана уу.'
      }, {
        status: 400
      });
      const base = Math.max(cur.expires_at, now());
      const expiresAt = base + days * 86400000;
      await db.prepare('UPDATE memberships SET expires_at=?, status=? WHERE id=?').run(expiresAt, 'active', cur.id);
      await audit(actor, 'membership.extend', 'user', userId, {
        days,
        expiresAt
      });
      return NextResponse.json({
        ok: true,
        expiresAt
      });
    }
    if (action === 'set_expiry') {
      const cur = await activeMembership(userId);
      if (!cur) return NextResponse.json({
        error: 'Идэвхтэй эрх байхгүй.'
      }, {
        status: 400
      });
      const expiresAt = new Date(`${b.date}T23:59:59+08:00`).getTime();
      if (!b.date || Number.isNaN(expiresAt)) return NextResponse.json({
        error: 'Огноо буруу байна.'
      }, {
        status: 400
      });
      await db.prepare('UPDATE memberships SET expires_at=? WHERE id=?').run(expiresAt, cur.id);
      await audit(actor, 'membership.set_expiry', 'user', userId, {
        date: b.date,
        expiresAt
      });
      return NextResponse.json({
        ok: true,
        expiresAt
      });
    }
    if (action === 'revoke') {
      await db.prepare("UPDATE memberships SET status='revoked' WHERE user_id=? AND status='active'").run(userId);
      await audit(actor, 'membership.revoke', 'user', userId, {});
      return NextResponse.json({
        ok: true
      });
    }
    if (action === 'suspend') {
      await db.prepare("UPDATE users SET status='suspended' WHERE id=?").run(userId);
      await audit(actor, 'user.suspend', 'user', userId, {});
      return NextResponse.json({
        ok: true
      });
    }
    if (action === 'reactivate') {
      await db.prepare("UPDATE users SET status='active' WHERE id=?").run(userId);
      await audit(actor, 'user.reactivate', 'user', userId, {});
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
