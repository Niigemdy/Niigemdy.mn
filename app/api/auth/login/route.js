import { NextResponse } from 'next/server';
import {
  createSession, setSessionCookie, accountPayload,
  findUserByPhone, checkPassword, validatePhone,
} from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// POST /api/auth/login — phone + password.
export async function POST(req) {
  try {
    const body = await req.json();
    const phone = validatePhone(body.phone);
    if (!phone) return NextResponse.json({ error: 'Утасны дугаар буруу байна. 8 оронтай (Жишээ: 99112345) оруулна уу.' }, { status: 400 });

    const user = findUserByPhone(phone);
    if (!user || !checkPassword(user, String(body.password || ''))) {
      return NextResponse.json({ error: 'Утасны дугаар эсвэл нууц үг буруу байна.' }, { status: 401 });
    }
    if (user.status === 'suspended') {
      return NextResponse.json({ error: 'Таны бүртгэл түр хаагдсан байна. Админтай холбогдоно уу.' }, { status: 403 });
    }

    db.prepare('UPDATE users SET last_login_at=? WHERE id=?').run(now(), user.id);
    const token = createSession(user.id);
    setSessionCookie(token);
    audit({ id: user.id, phone }, 'user.login', 'user', user.id);
    return NextResponse.json({ ok: true, ...accountPayload(user) });
  } catch (e) {
    return NextResponse.json({ error: 'Нэвтрэхэд алдаа гарлаа.' }, { status: 500 });
  }
}
