import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// POST /api/admin/import — CSV import of questions.
// Expected columns (header row, order flexible):
//   id?,topic?,level?,text,options,answer,explanation?
// options = separated by | (pipe). setId (optional) attaches them to an exam/drill.
// Accepts text/csv bodies. Returns counts + skipped rows with reasons.

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;else cur += ch;
    } else if (ch === '"') quoted = true;else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map(s => s.trim());
}
export async function POST(req) {
  try {
    const actor = await requireRole('editor');
    const contentType = req.headers.get('content-type') || '';
    let csv, setId;
    if (contentType.includes('application/json')) {
      const b = await req.json();
      csv = String(b.csv || '');
      setId = b.setId ? String(b.setId) : null;
    } else {
      csv = await req.text();
      setId = new URL(req.url).searchParams.get('set');
    }
    const lines = csv.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return NextResponse.json({
      error: 'CSV мөрүүд хоосон байна.'
    }, {
      status: 400
    });
    const header = splitCsvLine(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, '_'));
    const col = name => header.indexOf(name);
    const need = ['text', 'options', 'answer'];
    for (const n of need) if (col(n) === -1) return NextResponse.json({
      error: `Багана олдсонгүй: ${n}`
    }, {
      status: 400
    });
    let created = 0,
      updated = 0,
      skipped = [];
    const upQ = db.prepare(`INSERT INTO questions(id,topic,level,text,image,image_alt,options,answer,explanation,verified,status,created_at,updated_at)
      VALUES(@id,@topic,@level,@text,@image,@image_alt,@options,@answer,@explanation,0,'draft',@now,@now)
      ON CONFLICT(id) DO UPDATE SET text=excluded.text, options=excluded.options, answer=excluded.answer,
        explanation=excluded.explanation, topic=excluded.topic, level=excluded.level, updated_at=excluded.updated_at`);
    const insSQ = db.prepare('INSERT OR IGNORE INTO set_questions(set_id,question_id,ord) VALUES(?,?,?)');
    await db.transaction(async () => {
      for (let i = 1; i < lines.length; i++) {
        const cells = splitCsvLine(lines[i]);
        const get = name => col(name) >= 0 ? (cells[col(name)] || '').trim() : '';
        const text = get('text');
        const options = get('options').split('|').map(o => o.trim()).filter(Boolean);
        const answer = get('answer').toUpperCase();
        if (!text || options.length < 2 || !/^[A-E]$/.test(answer) || answer.charCodeAt(0) - 65 >= options.length) {
          skipped.push({
            line: i + 1,
            reason: 'текст/хариулт буруу'
          });
          continue;
        }
        const id = get('id') || `imp${now().toString(36)}${i}`;
        const isNew = !(await db.prepare('SELECT 1 FROM questions WHERE id=?').get(id));
        await upQ.run({
          id,
          topic: get('topic') || null,
          level: get('level') || null,
          text,
          image: null,
          image_alt: null,
          options: JSON.stringify(options),
          answer,
          explanation: get('explanation') || null,
          now: now()
        });
        if (setId) {
          const ord = (await db.prepare('SELECT COALESCE(MAX(ord),-1)+1 n FROM set_questions WHERE set_id=?').get(setId)).n;
          await insSQ.run(setId, id, ord);
        }
        isNew ? created++ : updated++;
      }
    })();
    await audit(actor, 'questions.import', 'set', setId || '—', {
      created,
      updated,
      skipped: skipped.length
    });
    return NextResponse.json({
      ok: true,
      created,
      updated,
      skipped
    });
  } catch (e) {
    if (e?.status) return NextResponse.json({
      error: e.message
    }, {
      status: e.status
    });
    return NextResponse.json({
      error: 'Импортлоход алдаа гарлаа.'
    }, {
      status: 500
    });
  }
}
