import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { destroySession, clearSessionCookie, SESSION_COOKIE } from '@/lib/api-core';

// POST /api/auth/logout
export async function POST() {
  await destroySession(cookies().get(SESSION_COOKIE)?.value);
  clearSessionCookie();
  return NextResponse.json({
    ok: true
  });
}
