import { NextResponse } from 'next/server';
import { currentUser, isPremium } from '@/lib/api-core';
import { db } from '@/lib/db';

// GET /api/announcements — active announcements targeted to the visitor
// (all + their audience segment). No login required; anonymous sees "all".
export async function GET() {
  try {
    const user = await currentUser();
    const premium = user ? await isPremium(user.id) : false;
    const rows = await db.prepare('SELECT id, title, body, audience, created_at FROM announcements WHERE active=1 ORDER BY id DESC LIMIT 10').all();
    const visible = rows.filter(a => a.audience === 'all' || user && a.audience === 'premium' === premium);
    return NextResponse.json({
      announcements: visible
    });
  } catch {
    return NextResponse.json({
      announcements: []
    });
  }
}
