import { NextResponse } from 'next/server';
import { createSession, setSessionCookie, accountPayload, findUserByPhone, checkPassword, validatePhone, loginBlocked, loginFailed, loginReset } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// POST /api/auth/login — phone + password.
export async function POST(req) {
  try {
    const body = await req.json();
    const phone = validatePhone(body.phone);
    if (!phone) return NextResponse.json({
      error: 'Утасны дугаар буруу байна. 8 оронтай (Жишээ: 99112345) оруулна уу.'
    }, {
      status: 400
    });
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const limiterKey = `${ip}:${phone}`;
    if (await loginBlocked(limiterKey)) {
      return NextResponse.json({
        error: 'Хэт олон буруу оролдлого. 15 минутын дараа дахин оролдоно уу.'
      }, {
        status: 429
      });
    }
    const user = await findUserByPhone(phone);
    if (!user || !(await checkPassword(user, String(body.password || '')))) {
      await loginFailed(limiterKey);
      return NextResponse.json({
        error: 'Утасны дугаар эсвэл нууц үг буруу байна.'
      }, {
        status: 401
      });
    }
    await loginReset(limiterKey);
    if (user.status === 'suspended') {
      return NextResponse.json({
        error: 'Таны бүртгэл түр хаагдсан байна. Админтай холбогдоно уу.'
      }, {
        status: 403
      });
    }
    await db.prepare('UPDATE users SET last_login_at=? WHERE id=?').run(now(), user.id);
    const token = await createSession(user.id);
    setSessionCookie(token);
    await audit({
      id: user.id,
      phone
    }, 'user.login', 'user', user.id);
    return NextResponse.json({
      ok: true,
      ...(await accountPayload(user))
    });
  } catch (e) {
    return NextResponse.json({
      error: 'Нэвтрэхэд алдаа гарлаа.'
    }, {
      status: 500
    });
  }
}
