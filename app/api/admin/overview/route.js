import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api-core';
import { db, now } from '@/lib/db';

// GET /api/admin/overview — real counts + 30-day trends. Admin+ only.
export async function GET() {
  try {
    await requireRole('admin');
    const one = async (sql, ...a) => await db.prepare(sql).get(...a);
    const students = one('SELECT COUNT(*) c FROM users WHERE role=?', 'student').c;
    const today = now(),
      monthAgo = today - 30 * 86400000;
    const activePremium = one(`SELECT COUNT(DISTINCT m.user_id) c FROM memberships m
      WHERE m.plan_id != 'free' AND m.status='active' AND m.expires_at > ?`, today).c;
    const expired = one(`SELECT COUNT(DISTINCT m.user_id) c FROM memberships m
      WHERE m.plan_id != 'free' AND (m.status != 'active' OR m.expires_at <= ?)`, today).c;
    const revenueApproved = one("SELECT COALESCE(SUM(amount),0) c FROM payments WHERE status='approved'").c;
    const revenue30 = one("SELECT COALESCE(SUM(amount),0) c FROM payments WHERE status='approved' AND created_at > ?", monthAgo).c;
    const pendingPayments = one("SELECT COUNT(*) c FROM payments WHERE status='pending'").c;
    const questions = one('SELECT COUNT(*) c FROM questions').c;
    const published = one("SELECT COUNT(*) c FROM questions WHERE status='published'").c;
    const exams = one("SELECT COUNT(*) c FROM question_sets WHERE kind='exam'").c;
    const drills = one("SELECT COUNT(*) c FROM question_sets WHERE kind='drill'").c;
    const videos = one("SELECT COUNT(*) c FROM media WHERE kind='video' AND published=1").c;
    const pdfs = one("SELECT COUNT(*) c FROM media WHERE kind='pdf' AND published=1").c;
    const results7 = one('SELECT COUNT(*) c FROM results WHERE created_at > ?', today - 7 * 86400000).c;
    const logins7 = one('SELECT COUNT(*) c FROM users WHERE last_login_at > ?', today - 7 * 86400000).c;

    // signups per day, last 14 days
    const since = today - 14 * 86400000;
    const signupRows = await db.prepare('SELECT created_at FROM users WHERE created_at > ?').all(since);
    const trend = {};
    for (let i = 13; i >= 0; i--) trend[new Date(today - i * 86400000).toISOString().slice(5, 10)] = 0;
    for (const r of signupRows) {
      const k = new Date(r.created_at).toISOString().slice(5, 10);
      if (k in trend) trend[k]++;
    }
    return NextResponse.json({
      students,
      activePremium,
      expired,
      freeStudents: Math.max(0, students - activePremium - expired),
      revenueApproved,
      revenue30,
      pendingPayments,
      questions,
      published,
      exams,
      drills,
      videos,
      pdfs,
      results7,
      logins7,
      signupTrend: trend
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
