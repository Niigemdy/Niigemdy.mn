import { NextResponse } from 'next/server';
import { createSession, setSessionCookie, currentUser, accountPayload, findUserByPhone, checkPassword, createUser, validatePhone } from '@/lib/api-core';
import { db, now, audit } from '@/lib/db';

// POST /api/auth/signup — phone + password + grade (+ optional name).
export async function POST(req) {
  try {
    const body = await req.json();
    const phone = validatePhone(body.phone);
    if (!phone) return NextResponse.json({
      error: 'Утасны дугаар буруу байна. 8 оронтай (Жишээ: 99112345) оруулна уу.'
    }, {
      status: 400
    });
    const password = String(body.password || '');
    if (password.length < 4) return NextResponse.json({
      error: 'Нууц үг дор хаяж 4 тэмдэгт байх ёстой.'
    }, {
      status: 400
    });
    const grade = Number(body.grade);
    if (![9, 10, 11, 12].includes(grade)) return NextResponse.json({
      error: 'Ангиа сонгоно уу (9–12).'
    }, {
      status: 400
    });
    if (await findUserByPhone(phone)) return NextResponse.json({
      error: 'Энэ дугаараар бүртгэлтэй байна. Нэвтэрч орно уу.'
    }, {
      status: 409
    });
    const user = await createUser({
      phone,
      password,
      grade,
      fullName: String(body.fullName || '').trim() || null
    });
    const token = await createSession(user.id);
    setSessionCookie(token);
    await audit({
      id: user.id,
      phone
    }, 'user.signup', 'user', user.id, {
      grade
    });
    return NextResponse.json({
      ok: true,
      ...(await accountPayload(user)),
      isNewUser: true
    });
  } catch (e) {
    return NextResponse.json({
      error: 'Бүртгэл үүсгэхэд алдаа гарлаа.'
    }, {
      status: 500
    });
  }
}
