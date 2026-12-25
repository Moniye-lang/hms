import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
  canSessionAccessPortal,
  isPortalConfigured,
  type PortalType,
} from '@/server/portalAuth';

const VALID_PORTALS: PortalType[] = ['admin', 'room_staff', 'stock_staff'];

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const portalParam = searchParams.get('portal') as PortalType | null;
  const requiredPortal: PortalType =
    portalParam && VALID_PORTALS.includes(portalParam) ? portalParam : 'admin';

  const rawToken = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(rawToken);
  const authenticated = canSessionAccessPortal(session, requiredPortal);

  return NextResponse.json(
    {
      authenticated,
      configured: isPortalConfigured(requiredPortal),
      portal: authenticated ? session?.portal : undefined,
      username: authenticated ? session?.username : undefined,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
