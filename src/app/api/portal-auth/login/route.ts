import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  signPortalSession,
  createSessionExpiry,
  type PortalType,
} from '@/server/portalAuth';
import { verifyDbPortalLogin } from '@/server/portalAccounts';
import { appendStaffLog } from '@/server/staffLogs';
import { checkRateLimit } from '@/server/rateLimit';

const VALID_PORTALS: PortalType[] = ['admin', 'room_staff', 'stock_staff'];

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`portal-login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  let body: { portal?: PortalType; username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const portal = body?.portal;
  const username = body?.username || '';
  const password = body?.password || '';

  if (!portal || !VALID_PORTALS.includes(portal)) {
    return NextResponse.json({ error: 'Invalid portal specified' }, { status: 400 });
  }

  const result = await verifyDbPortalLogin(portal, username, password);
  if (!result.ok) {
    if (result.needsAdminSetup) {
      return NextResponse.json(
        {
          error: 'No Admin account has been created yet. Set up the first Admin account at /admin.',
          needsAdminSetup: true,
        },
        { status: 403 }
      );
    }
    if (result.wrongPortal) {
      return NextResponse.json(
        { error: 'This account does not have permission to access this portal.' },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: 'Invalid username or password. Please check your credentials and try again.' },
      { status: 401 }
    );
  }

  const token = signPortalSession({
    portal: result.account.role,
    username: result.account.username,
    exp: createSessionExpiry(),
  });

  const portalLabel =
    portal === 'admin'
      ? 'Admin Dashboard'
      : portal === 'room_staff'
      ? 'Room Management Staff'
      : 'Stock Report Staff';

  await appendStaffLog({
    actorUsername: result.account.username,
    actorName: result.account.displayName,
    portal,
    category: 'auth',
    action: 'Signed In',
    details: `Signed into ${portalLabel} portal as @${result.account.username}.`,
    targetRef: portalLabel,
  });

  const response = NextResponse.json({
    authenticated: true,
    portal: result.account.role,
    username: result.account.username,
    displayName: result.account.displayName,
  });

  response.cookies.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 12 * 60 * 60,
  });

  return response;
}
