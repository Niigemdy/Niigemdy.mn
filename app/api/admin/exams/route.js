import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// Exam (question set) CRUD. Editor+ only.
// GET list | POST create | PATCH update | DELETE remove.

function parseSetBody(b) {
  const title = String(b.title || '').trim();
  if (!title) return {
    error: 'Гарчиг хоосон байна.'
  };
  const kind = b.kind === 'drill' ? 'drill' : 'exam';
  const fields = {
    kind,
    title,
    free: b.free ? 1 : 0,
    duration_minutes: b.durationMinutes ? Math.max(1, Math.min(300, Number(b.durationMinutes))) : null,
    topic_id: b.topicId || null,
    level: b.level || null,
    year: b.year ? Number(b.year) : null,
    variant: b.variant ? String(b.variant).slice(0, 40) : null,
    status: ['published', 'draft'].includes(b.status) ? b.status : 'published'
  };
  if (kind === 'exam' && !fields.year) return {
    error: 'Сорилын он заагдана уу.'
  };
  if (kind === 'drill' && !(fields.topic_id && fields.level)) return {
    error: 'Дасгалд сэдэв ба түвшин заагдана уу.'
  };
  return {
    fields
  };
}
export async function GET() {
  try {
    await requireRole('editor');
    const sets = await Promise.all((await db.prepare('SELECT * FROM question_sets ORDER BY kind, id').all()).map(async s => ({
      ...s,
      count: (await db.prepare('SELECT COUNT(*) c FROM set_questions WHERE set_id=?').get(s.id)).c
    })));
    return NextResponse.json({
      sets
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
    } = parseSetBody(b);
    if (error) return NextResponse.json({
      error
    }, {
      status: 400
    });
    const id = String(b.id || '').trim() || `${fields.kind === 'exam' ? 'exam' : fields.topic_id}/${now().toString(36)}`;
    if (await db.prepare('SELECT 1 FROM question_sets WHERE id=?').get(id)) {
      return NextResponse.json({
        error: 'Энэ ID-тай сорил бүртгэлтэй байна.'
      }, {
        status: 409
      });
    }
    await db.prepare(`INSERT INTO question_sets(id,kind,title,free,duration_minutes,topic_id,level,year,variant,status,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(id, fields.kind, fields.title, fields.free, fields.duration_minutes, fields.topic_id, fields.level, fields.year, fields.variant, fields.status, now());
    await audit(actor, 'set.create', 'set', id, {
      kind: fields.kind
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
    const cur = await db.prepare('SELECT * FROM question_sets WHERE id=?').get(id);
    if (!cur) return NextResponse.json({
      error: 'Сорил олдсонгүй.'
    }, {
      status: 404
    });

    // Partial update: only the provided editable fields.
    const patch = {};
    if (b.title !== undefined) patch.title = String(b.title).trim() || cur.title;
    if (b.free !== undefined) patch.free = b.free ? 1 : 0;
    if (b.durationMinutes !== undefined) patch.duration_minutes = b.durationMinutes ? Number(b.durationMinutes) : null;
    if (b.year !== undefined) patch.year = b.year ? Number(b.year) : null;
    if (b.variant !== undefined) patch.variant = b.variant ? String(b.variant).slice(0, 40) : null;
    if (b.status !== undefined) patch.status = ['published', 'draft'].includes(b.status) ? b.status : cur.status;
    if (b.questionIds !== undefined) {
      // replace question order for the set
      await db.prepare('DELETE FROM set_questions WHERE set_id=?').run(id);
      const ins = db.prepare('INSERT OR IGNORE INTO set_questions(set_id,question_id,ord) VALUES(?,?,?)');
      (b.questionIds || []).forEach((qid, i) => ins.run(id, String(qid), i));
    }
    const keys = Object.keys(patch);
    if (keys.length) {
      await db.prepare(`UPDATE question_sets SET ${keys.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...keys.map(k => patch[k]), id);
    }
    await audit(actor, 'set.update', 'set', id, {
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
    if (await db.prepare('SELECT 1 FROM question_sets WHERE id=?').get(id)) {
      await db.prepare('DELETE FROM question_sets WHERE id=?').run(id); // set_questions cascade; questions stay
      await audit(actor, 'set.delete', 'set', id, {});
      return NextResponse.json({
        ok: true
      });
    }
    return NextResponse.json({
      error: 'Сорил олдсонгүй.'
    }, {
      status: 404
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
