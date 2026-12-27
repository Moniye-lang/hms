import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  signPortalSession,
  createSessionExpiry,
} from '@/server/portalAuth';
import { hasAnyAdminAccount, createPortalAccount } from '@/server/portalAccounts';
import { appendStaffLog } from '@/server/staffLogs';

/**
 * One-time initial Admin setup — only allowed when zero Admin accounts exist in MongoDB.
 */
export async function POST(req: Request) {
  const alreadyHasAdmin = await hasAnyAdminAccount();
  if (alreadyHasAdmin) {
    return NextResponse.json(
      { error: 'An Admin account already exists. Please sign in instead.' },
      { status: 403 }
    );
  }

  let body: { username?: string; displayName?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const created = await createPortalAccount({
    username: body.username || '',
    displayName: body.displayName || body.username || 'Admin',
    role: 'admin',
    password: body.password || '',
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  const token = signPortalSession({
    portal: 'admin',
    username: created.account.username,
    tv: created.account.tokenVersion || 1,
    exp: createSessionExpiry(),
  });

  await appendStaffLog({
    actorUsername: created.account.username,
    actorName: created.account.displayName,
    portal: 'admin',
    category: 'auth',
    action: 'Created Primary Admin',
    details: `Completed first-time Admin account setup (@${created.account.username}) and signed in.`,
    targetRef: created.account.username,
  });

  const response = NextResponse.json(
    {
      authenticated: true,
      portal: 'admin',
      username: created.account.username,
      displayName: created.account.displayName,
    },
    { status: 201 }
  );

  response.cookies.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 12 * 60 * 60,
  });

  return response;
}
