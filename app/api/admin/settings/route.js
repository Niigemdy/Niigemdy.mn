import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, getSetting, setSetting, audit, now } from '@/lib/db';

// Settings (eesh date, daily goal, banner, platform toggles) + audit log view.
// GET /api/admin/settings — settings + audit log (admin+).
// PATCH /api/admin/settings — update settings (admin+).

const EDITABLE = {
  eesh_date: v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) || v === null ? v : undefined,
  daily_goal: v => Number.isInteger(v) && v > 0 && v <= 500 ? v : undefined,
  announcements_banner: v => typeof v === 'boolean' ? v : undefined
};
export async function GET() {
  try {
    await requireRole('admin');
    const settings = {};
    for (const row of await db.prepare('SELECT key, value FROM settings').all()) settings[row.key] = JSON.parse(row.value);
    const auditLog = await db.prepare(`
      SELECT a.id, a.actor_phone, a.action, a.target_type, a.target_id, a.detail, a.at
      FROM audit_log a ORDER BY a.id DESC LIMIT 200`).all();
    return NextResponse.json({
      settings,
      auditLog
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
    const changed = {};
    for (const [key, val] of Object.entries(b)) {
      const norm = EDITABLE[key] ? EDITABLE[key](val) : undefined;
      if (norm !== undefined) {
        await setSetting(key, norm);
        changed[key] = norm;
      }
    }
    if (Object.keys(changed).length) await audit(actor, 'settings.update', 'settings', 'app', changed);
    return NextResponse.json({
      ok: true,
      changed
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
