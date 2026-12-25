import { NextResponse } from 'next/server';
import { requireUser, accountPayload } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// PATCH /api/profile — update the logged-in student's profile.
// Only the fields the product collects; nothing else is stored.
const MAX_AVATAR_BYTES = 200 * 1024; // 200 KB data-URL cap
const TARGET_SCORES = [500, 600, 650, 700, 750, 800];
export async function PATCH(req) {
  try {
    const user = await requireUser();
    const b = await req.json();
    const patch = {};
    if (b.fullName !== undefined) {
      const name = String(b.fullName || '').trim().slice(0, 80);
      patch.full_name = name || null;
    }
    if (b.email !== undefined) {
      const email = String(b.email || '').trim().slice(0, 120);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({
          error: 'И-мэйл хаяг буруу байна.'
        }, {
          status: 400
        });
      }
      patch.email = email || null;
    }
    if (b.school !== undefined) patch.school = String(b.school || '').trim().slice(0, 120) || null;
    if (b.grade !== undefined) {
      const g = Number(b.grade);
      if (!(g === 0 || [9, 10, 11, 12].includes(g))) return NextResponse.json({
        error: 'Анги буруу байна (9–12).'
      }, {
        status: 400
      });
      patch.grade = g || null;
    }
    if (b.targetScore !== undefined) {
      const t = Number(b.targetScore);
      if (!(t === 0 || TARGET_SCORES.includes(t))) return NextResponse.json({
        error: 'Зорилтот оноо: 500/600/650/700/750/800.'
      }, {
        status: 400
      });
      patch.target_score = t || null;
    }
    if (b.avatar !== undefined) {
      const a = String(b.avatar || '');
      if (a && !a.startsWith('data:image/')) return NextResponse.json({
        error: 'Зураг оруулж чадсангүй.'
      }, {
        status: 400
      });
      if (a.length > MAX_AVATAR_BYTES) return NextResponse.json({
        error: 'Зургийн хэмжээ 200KB хэтэрч байна.'
      }, {
        status: 400
      });
      patch.avatar = a || null;
    }
    const keys = Object.keys(patch);
    if (keys.length) {
      const sets = keys.map(k => `${k}=?`).join(', ');
      await db.prepare(`UPDATE users SET ${sets} WHERE id=?`).run(...keys.map(k => patch[k]), user.id);
      await audit(user, 'profile.update', 'user', user.id, {
        fields: keys
      });
    }
    const fresh = await db.prepare('SELECT * FROM users WHERE id=?').get(user.id);
    return NextResponse.json({
      ok: true,
      ...(await accountPayload(fresh))
    });
  } catch (e) {
    if (e?.status) return NextResponse.json({
      error: e.message
    }, {
      status: e.status
    });
    return NextResponse.json({
      error: 'Хадгалахад алдаа гарлаа.'
    }, {
      status: 500
    });
  }
}
