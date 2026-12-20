import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { verifyPassword, signJwt } from '@/server/auth';
import { checkRateLimit } from '@/server/rateLimit';

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`login:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many login attempts. Please wait.' }, { status: 429 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { email, password } = body || {};
  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
  }

  const staff = db.staffUsers.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!staff || !verifyPassword(password, staff.passwordHash)) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const token = signJwt({ sub: staff.id, email: staff.email, role: staff.role });
  db.logAudit(staff.email, 'STAFF_LOGIN', staff.id);

  const res = NextResponse.json({
    user: { id: staff.id, email: staff.email, role: staff.role },
  });

  res.cookies.set('paramount_staff_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });

  return res;
}
