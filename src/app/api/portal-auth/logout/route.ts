import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
} from '@/server/portalAuth';
import { findPortalAccountByUsername } from '@/server/portalAccounts';
import { appendStaffLog } from '@/server/staffLogs';

const PORTAL_NAMES = {
  admin: 'Admin Dashboard',
  room_staff: 'Room Management Staff',
  stock_staff: 'Stock Report Staff',
  menu_admin: 'Menu Admin',
} as const;

export async function POST(req: Request) {
  const token = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(token);

  if (session) {
    const account = await findPortalAccountByUsername(session.username);
    await appendStaffLog({
      actorUsername: session.username,
      actorName: account?.displayName || session.username,
      portal: session.portal,
      category: 'auth',
      action: 'Signed Out',
      details: `Signed out of ${PORTAL_NAMES[session.portal]}.`,
    });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(PORTAL_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
