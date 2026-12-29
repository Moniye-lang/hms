import { NextResponse } from 'next/server';
import {
  canSessionAccessPortal,
  type PortalType,
} from '@/server/portalAuth';
import { hasAnyAdminAccount } from '@/server/portalAccounts';
import { getVerifiedPortalActor } from '@/server/portalGuard';

const VALID_PORTALS: PortalType[] = ['admin', 'room_staff', 'stock_staff', 'menu_admin'];

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const portalParam = searchParams.get('portal') as PortalType | null;
  const requiredPortal: PortalType | 'any' =
    portalParam && VALID_PORTALS.includes(portalParam) ? portalParam : 'any';

  const hasAdmin = await hasAnyAdminAccount();
  const actor = await getVerifiedPortalActor(req);

  const authenticated =
    hasAdmin &&
    Boolean(actor) &&
    (requiredPortal === 'any' ||
      canSessionAccessPortal(actor?.session || null, requiredPortal));

  const redirectTo =
    authenticated && actor
      ? actor.portal === 'admin'
        ? '/admin'
        : actor.portal === 'room_staff'
        ? '/room-staff'
        : actor.portal === 'menu_admin'
        ? '/menu-admin'
        : '/stock-staff'
      : undefined;

  return NextResponse.json(
    {
      authenticated,
      hasAdmin,
      portal: authenticated ? actor?.portal : undefined,
      username: authenticated ? actor?.username : undefined,
      displayName: authenticated ? actor?.displayName : undefined,
      redirectTo,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
