import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  verifyPortalLogin,
  signPortalSession,
  createSessionExpiry,
  type PortalType,
} from '@/server/portalAuth';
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

  const result = verifyPortalLogin(portal, username, password);
  if (!result.ok) {
    if (result.notConfigured) {
      return NextResponse.json(
        {
          error:
            'Credentials for this portal are not configured yet. Please set them in your .env file and restart the server.',
          notConfigured: true,
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Invalid username or password. Please check your credentials and try again.' },
      { status: 401 }
    );
  }

  const token = signPortalSession({
    portal: result.grantedPortal,
    username: result.username,
    exp: createSessionExpiry(),
  });

  const response = NextResponse.json({
    authenticated: true,
    portal: result.grantedPortal,
    username: result.username,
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
