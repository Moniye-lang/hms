import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  signPortalSession,
  createSessionExpiry,
  type PortalType,
} from '@/server/portalAuth';
import { verifyDbPortalLogin } from '@/server/portalAccounts';
import { appendStaffLog } from '@/server/staffLogs';
import {
  checkRateLimit,
  checkLoginLockout,
  recordFailedLogin,
  clearLoginFailures,
} from '@/server/rateLimit';

const VALID_PORTALS: Array<PortalType | 'auto'> = [
  'auto',
  'admin',
  'room_staff',
  'stock_staff',
  'menu_admin',
];

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`portal-login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  let body: { portal?: PortalType | 'auto'; username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const requestedPortal = body?.portal || 'auto';
  const username = (body?.username || '').trim();
  const password = body?.password || '';

  if (!VALID_PORTALS.includes(requestedPortal)) {
    return NextResponse.json({ error: 'Invalid portal specified' }, { status: 400 });
  }

  // Per-username brute-force lockout (5 consecutive failures -> 15 min cooldown)
  const lockout = checkLoginLockout(username);
  if (lockout.locked) {
    const mins = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`,
      },
      { status: 429 }
    );
  }

  const result = await verifyDbPortalLogin(requestedPortal, username, password);
  if (!result.ok) {
    if (result.needsAdminSetup) {
      return NextResponse.json(
        {
          error: 'No Admin account has been created yet. Complete first-time Admin setup below.',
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

    const failState = recordFailedLogin(username);
    if (failState.lockedNow && username) {
      await appendStaffLog({
        actorUsername: username,
        actorName: username,
        portal: requestedPortal === 'auto' ? 'admin' : requestedPortal,
        category: 'auth',
        action: 'Login Temporarily Locked',
        details: `5 consecutive failed sign-in attempts for @${username}. Locked for 15 minutes.`,
        targetRef: username,
      });
      return NextResponse.json(
        {
          error:
            'Too many incorrect password attempts. This account is locked for 15 minutes.',
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        error: 'Invalid username or password. Please check your credentials and try again.',
      },
      { status: 401 }
    );
  }

  clearLoginFailures(username);

  const grantedPortal: PortalType = result.account.role;
  const effectivePortal: PortalType =
    requestedPortal === 'auto' ? grantedPortal : requestedPortal;

  const token = signPortalSession({
    portal: grantedPortal,
    username: result.account.username,
    tv: result.account.tokenVersion || 1,
    exp: createSessionExpiry(),
  });

  const portalLabel =
    effectivePortal === 'admin'
      ? 'Admin Dashboard'
      : effectivePortal === 'room_staff'
      ? 'Room Management Staff'
      : effectivePortal === 'menu_admin'
      ? 'Menu Admin'
      : 'Stock Report Staff';

  await appendStaffLog({
    actorUsername: result.account.username,
    actorName: result.account.displayName,
    portal: effectivePortal,
    category: 'auth',
    action: 'Signed In',
    details: `Signed into ${portalLabel} portal as @${result.account.username}.`,
    targetRef: portalLabel,
  });

  const redirectTo =
    grantedPortal === 'admin'
      ? '/admin'
      : grantedPortal === 'room_staff'
      ? '/room-staff'
      : grantedPortal === 'menu_admin'
      ? '/menu-admin'
      : '/stock-staff';

  const response = NextResponse.json({
    authenticated: true,
    portal: grantedPortal,
    username: result.account.username,
    displayName: result.account.displayName,
    redirectTo,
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
