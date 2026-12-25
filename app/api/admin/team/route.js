import { NextResponse } from 'next/server';
import { requireRole, createUser, validatePhone } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// Team (RBAC) management: invite editors/admins, change roles, deactivate.
// OWNER ONLY for role changes: the existing owner keeps full control;
// admins cannot touch owner/RBAC.

const ASSIGNABLE = ['student', 'editor', 'admin']; // 'owner' is never assignable

export async function GET() {
  try {
    await requireRole('admin');
    const team = await db.prepare(`
      SELECT id, phone, full_name, role, status, created_at, last_login_at
      FROM users WHERE role IN ('editor','admin','owner') ORDER BY role DESC, id`).all();
    return NextResponse.json({
      team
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

// POST — add a team member (editor/admin). Owner only.
export async function POST(req) {
  try {
    const actor = await requireRole('owner');
    const b = await req.json();
    const phone = validatePhone(b.phone);
    if (!phone) return NextResponse.json({
      error: 'Утасны дугаар буруу байна.'
    }, {
      status: 400
    });
    if (!ASSIGNABLE.includes(b.role)) return NextResponse.json({
      error: 'Эрх буруу байна.'
    }, {
      status: 400
    });
    if (String(b.password || '').length < 6) return NextResponse.json({
      error: 'Нууц үг дор хаяж 6 тэмдэгт.'
    }, {
      status: 400
    });
    if (await db.prepare('SELECT 1 FROM users WHERE phone=?').get(phone)) {
      return NextResponse.json({
        error: 'Энэ дугаар бүртгэлтэй байна.'
      }, {
        status: 409
      });
    }
    const user = await createUser({
      phone,
      password: String(b.password),
      role: b.role,
      fullName: String(b.fullName || '').trim() || null
    });
    await audit(actor, 'team.create', 'user', user.id, {
      role: b.role,
      phone
    });
    return NextResponse.json({
      ok: true,
      id: user.id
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

// PATCH — change a member's role or status. Owner only; owner account itself locked.
export async function PATCH(req) {
  try {
    const actor = await requireRole('owner');
    const b = await req.json();
    const user = await db.prepare('SELECT * FROM users WHERE id=?').get(Number(b.userId));
    if (!user || !['editor', 'admin'].includes(user.role)) {
      return NextResponse.json({
        error: 'Багийн гишүүн олдсонгүй.'
      }, {
        status: 404
      });
    }
    if (b.role !== undefined) {
      if (!ASSIGNABLE.includes(b.role)) return NextResponse.json({
        error: 'Эрх буруу байна.'
      }, {
        status: 400
      });
      await db.prepare('UPDATE users SET role=? WHERE id=?').run(b.role, user.id);
      await audit(actor, 'team.role', 'user', user.id, {
        role: b.role
      });
    }
    if (b.status !== undefined) {
      await db.prepare('UPDATE users SET status=? WHERE id=?').run(b.status === 'suspended' ? 'suspended' : 'active', user.id);
      await audit(actor, 'team.status', 'user', user.id, {
        status: b.status
      });
    }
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
