import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// Media (video lessons / PDFs): CRUD + publish toggle. Editor+ only.

export async function GET() {
  try {
    await requireRole('editor');
    return NextResponse.json({
      media: await db.prepare('SELECT * FROM media ORDER BY id DESC').all()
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
    const actor = await requireRole('editor');
    const b = await req.json();
    const kind = b.kind === 'pdf' ? 'pdf' : 'video';
    const title = String(b.title || '').trim();
    const url = String(b.url || '').trim();
    if (!title || !/^(https?:\/\/|\/)/.test(url)) return NextResponse.json({
      error: 'Гарчиг ба холбоос шаардлагатай.'
    }, {
      status: 400
    });
    const info = await db.prepare('INSERT INTO media(kind,title,url,topic,published,created_at) VALUES(?,?,?,?,?,?)').run(kind, title, url, String(b.topic || '').trim() || null, 0, now());
    await audit(actor, 'media.create', 'media', info.lastInsertRowid, {
      kind,
      title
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
    const actor = await requireRole('editor');
    const b = await req.json();
    const row = await db.prepare('SELECT * FROM media WHERE id=?').get(Number(b.id));
    if (!row) return NextResponse.json({
      error: 'Контент олдсонгүй.'
    }, {
      status: 404
    });
    const patch = {};
    if (b.title !== undefined) patch.title = String(b.title).trim() || row.title;
    if (b.url !== undefined) patch.url = String(b.url).trim() || row.url;
    if (b.topic !== undefined) patch.topic = String(b.topic).trim() || null;
    if (b.published !== undefined) patch.published = b.published ? 1 : 0;
    const keys = Object.keys(patch);
    if (keys.length) await db.prepare(`UPDATE media SET ${keys.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...keys.map(k => patch[k]), row.id);
    await audit(actor, 'media.update', 'media', row.id, patch);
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
    const actor = await requireRole('editor');
    const id = Number(new URL(req.url).searchParams.get('id'));
    await db.prepare('DELETE FROM media WHERE id=?').run(id);
    await audit(actor, 'media.delete', 'media', id, {});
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
