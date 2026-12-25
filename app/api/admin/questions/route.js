import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// Question & exam CRUD for CONTENT_EDITOR and above.
// GET /api/admin/questions?q=&topic=&status=&set= — list with filters.
// POST — create. PATCH — update. DELETE — remove.

function parseQuestionBody(b) {
  const options = Array.isArray(b.options) ? b.options.map(o => String(o).trim()).filter(Boolean) : [];
  if (options.length < 2) return {
    error: 'Хамгийн багадаа 2 хариулт шаардлагатай.'
  };
  const answer = String(b.answer || '').toUpperCase();
  if (!/^[A-E]$/.test(answer)) return {
    error: 'Хариулт A–E үсэг байх ёстой.'
  };
  const idx = answer.charCodeAt(0) - 65;
  if (idx >= options.length) return {
    error: 'Хариулт сонголтуудын тооноос хэтэрсэн байна.'
  };
  const text = String(b.text || '').trim();
  if (!text) return {
    error: 'Асуултын текст хоосон байна.'
  };
  return {
    fields: {
      topic: String(b.topic || '').trim() || null,
      level: String(b.level || '').trim() || null,
      text,
      image: String(b.image || '').trim() || null,
      image_alt: String(b.imageAlt || '').trim() || null,
      options: JSON.stringify(options),
      answer,
      explanation: String(b.explanation || '').trim() || null,
      verified: b.verified ? 1 : 0,
      status: ['published', 'draft', 'hidden'].includes(b.status) ? b.status : 'published'
    }
  };
}
export async function GET(req) {
  try {
    await requireRole('editor');
    const {
      searchParams
    } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim();
    const topic = searchParams.get('topic') || '';
    const status = searchParams.get('status') || '';
    const setId = searchParams.get('set') || '';
    let sql = 'SELECT * FROM questions WHERE 1=1';
    const args = [];
    if (q) {
      sql += ' AND text LIKE ?';
      args.push(`%${q}%`);
    }
    if (topic) {
      sql += ' AND topic=?';
      args.push(topic);
    }
    if (status) {
      sql += ' AND status=?';
      args.push(status);
    }
    if (setId) {
      sql += ' AND id IN (SELECT question_id FROM set_questions WHERE set_id=?)';
      args.push(setId);
    }
    sql += ' ORDER BY id DESC LIMIT 300';
    const rows = (await db.prepare(sql).all(...args)).map(r => ({
      ...r,
      options: JSON.parse(r.options)
    }));
    return NextResponse.json({
      questions: rows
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
    const {
      fields,
      error
    } = parseQuestionBody(b);
    if (error) return NextResponse.json({
      error
    }, {
      status: 400
    });
    const id = String(b.id || '').trim() || `q${now().toString(36)}${Math.floor(Math.random() * 999)}`;
    if (await db.prepare('SELECT 1 FROM questions WHERE id=?').get(id)) {
      return NextResponse.json({
        error: 'Энэ ID-тай асуулт бүртгэлтэй байна.'
      }, {
        status: 409
      });
    }
    await db.prepare(`INSERT INTO questions(id,topic,level,text,image,image_alt,options,answer,explanation,verified,status,created_at,updated_at)
      VALUES(@id,@topic,@level,@text,@image,@image_alt,@options,@answer,@explanation,@verified,@status,@now,@now)`).run({
      ...fields,
      id,
      now: now()
    });
    if (b.setId) {
      const ord = (await db.prepare('SELECT COALESCE(MAX(ord),-1)+1 n FROM set_questions WHERE set_id=?').get(b.setId)).n;
      await db.prepare('INSERT OR IGNORE INTO set_questions(set_id,question_id,ord) VALUES(?,?,?)').run(b.setId, id, ord);
    }
    await audit(actor, 'question.create', 'question', id, {
      setId: b.setId || null
    });
    return NextResponse.json({
      ok: true,
      id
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
    const id = String(b.id || '');
    const cur = await db.prepare('SELECT * FROM questions WHERE id=?').get(id);
    if (!cur) return NextResponse.json({
      error: 'Асуулт олдсонгүй.'
    }, {
      status: 404
    });
    const {
      fields,
      error
    } = parseQuestionBody(b);
    if (error) return NextResponse.json({
      error
    }, {
      status: 400
    });
    const keys = Object.keys(fields);
    await db.prepare(`UPDATE questions SET ${keys.map(k => `${k}=?`).join(',')}, updated_at=? WHERE id=?`).run(...keys.map(k => fields[k]), now(), id);
    await audit(actor, 'question.update', 'question', id, {
      fields: keys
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
    const actor = await requireRole('editor');
    const {
      searchParams
    } = new URL(req.url);
    const id = searchParams.get('id') || '';
    if (!(await db.prepare('SELECT 1 FROM questions WHERE id=?').get(id))) {
      return NextResponse.json({
        error: 'Асуулт олдсонгүй.'
      }, {
        status: 404
      });
    }
    await db.prepare('DELETE FROM questions WHERE id=?').run(id); // set_questions cascade
    await audit(actor, 'question.delete', 'question', id, {});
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
