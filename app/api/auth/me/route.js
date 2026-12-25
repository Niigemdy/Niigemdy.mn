import { NextResponse } from 'next/server';
import { currentUser, accountPayload } from '@/lib/api-core';

// GET /api/auth/me — current session + membership, or { user: null }.
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({
    user: null
  });
  return NextResponse.json(await accountPayload(user));
}
