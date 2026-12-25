import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
  canSessionAccessPortal,
  type PortalType,
} from '@/server/portalAuth';
import {
  hasAnyAdminAccount,
  findPortalAccountByUsername,
} from '@/server/portalAccounts';

const VALID_PORTALS: PortalType[] = ['admin', 'room_staff', 'stock_staff'];

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const portalParam = searchParams.get('portal') as PortalType | null;
  const requiredPortal: PortalType =
    portalParam && VALID_PORTALS.includes(portalParam) ? portalParam : 'admin';

  const hasAdmin = await hasAnyAdminAccount();
  const rawToken = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(rawToken);
  const authenticated = hasAdmin && canSessionAccessPortal(session, requiredPortal);

  let displayName: string | undefined;
  if (authenticated && session?.username) {
    const acc = await findPortalAccountByUsername(session.username);
    displayName = acc?.displayName || session.username;
  }

  return NextResponse.json(
    {
      authenticated,
      hasAdmin,
      portal: authenticated ? session?.portal : undefined,
      username: authenticated ? session?.username : undefined,
      displayName,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
