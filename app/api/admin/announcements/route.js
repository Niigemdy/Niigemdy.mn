import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// Announcements: list/create/update/delete. Admin+ only.

export async function GET() {
  try {
    await requireRole('admin');
    return NextResponse.json({
      announcements: await db.prepare('SELECT * FROM announcements ORDER BY id DESC').all()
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
export async function POST(req) {
  try {
    const actor = await requireRole('admin');
    const b = await req.json();
    const title = String(b.title || '').trim();
    const body = String(b.body || '').trim();
    if (!title || !body) return NextResponse.json({
      error: 'Гарчиг ба агуулга шаардлагатай.'
    }, {
      status: 400
    });
    const audience = ['all', 'free', 'premium'].includes(b.audience) ? b.audience : 'all';
    const info = await db.prepare('INSERT INTO announcements(title,body,audience,active,created_at) VALUES(?,?,?,?,?)').run(title, body, audience, 1, now());
    await audit(actor, 'announcement.create', 'announcement', info.lastInsertRowid, {
      title,
      audience
    });
    return NextResponse.json({
      ok: true,
      id: info.lastInsertRowid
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
    const row = await db.prepare('SELECT * FROM announcements WHERE id=?').get(Number(b.id));
    if (!row) return NextResponse.json({
      error: 'Зарлал олдсонгүй.'
    }, {
      status: 404
    });
    if (b.active !== undefined) {
      await db.prepare('UPDATE announcements SET active=? WHERE id=?').run(b.active ? 1 : 0, row.id);
    }
    if (b.title !== undefined || b.body !== undefined || b.audience !== undefined) {
      const title = b.title !== undefined ? String(b.title).trim() : row.title;
      const body = b.body !== undefined ? String(b.body).trim() : row.body;
      const audience = ['all', 'free', 'premium'].includes(b.audience) ? b.audience : row.audience;
      await db.prepare('UPDATE announcements SET title=?, body=?, audience=? WHERE id=?').run(title, body, audience, row.id);
    }
    await audit(actor, 'announcement.update', 'announcement', row.id, {
      fields: Object.keys(b).filter(k => k !== 'id')
    });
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
    const actor = await requireRole('admin');
    const id = new URL(req.url).searchParams.get('id');
    await db.prepare('DELETE FROM announcements WHERE id=?').run(Number(id));
    await audit(actor, 'announcement.delete', 'announcement', id, {});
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
