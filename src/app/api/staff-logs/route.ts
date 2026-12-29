import { NextResponse } from 'next/server';
import type { PortalType } from '@/server/portalAuth';
import { requirePortalSession } from '@/server/portalGuard';
import {
  appendStaffLog,
  listStaffLogs,
  type StaffLogCategory,
} from '@/server/staffLogs';

const VALID_PORTALS: PortalType[] = ['admin', 'room_staff', 'stock_staff', 'menu_admin'];
const VALID_CATEGORIES: StaffLogCategory[] = [
  'auth',
  'booking',
  'room',
  'stock',
  'report',
  'account',
  'maintenance',
];

export async function GET(req: Request) {
  // Room Staff does not view activity logs (only Reservation History); Admin & Stock Staff retain log access
  const guard = await requirePortalSession(req, ['admin', 'stock_staff']);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(req.url);
  const portalParam = searchParams.get('portal') as PortalType | null;
  const categoryParam = searchParams.get('category') as StaffLogCategory | null;
  const search = searchParams.get('search') || undefined;
  const limitRaw = Number(searchParams.get('limit') || '200');
  const limit = Number.isFinite(limitRaw) ? limitRaw : 200;

  // Admin can inspect all portals or filter by one; staff members are scoped to their portal
  const effectivePortal: PortalType | undefined =
    guard.actor.portal === 'admin'
      ? portalParam && VALID_PORTALS.includes(portalParam)
        ? portalParam
        : undefined
      : guard.actor.portal;

  const effectiveCategory: StaffLogCategory | undefined =
    categoryParam && VALID_CATEGORIES.includes(categoryParam) ? categoryParam : undefined;

  const logs = await listStaffLogs({
    portal: effectivePortal,
    category: effectiveCategory,
    search,
    limit,
  });

  return NextResponse.json(
    {
      logs,
      viewer: {
        username: guard.actor.username,
        portal: guard.actor.portal,
      },
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff', 'stock_staff', 'menu_admin']);
  if (!guard.ok) return guard.response;

  let body: {
    category?: StaffLogCategory;
    action?: string;
    details?: string;
    targetRef?: string;
    portal?: PortalType;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const category: StaffLogCategory =
    body.category && VALID_CATEGORIES.includes(body.category) ? body.category : 'room';
  const action = (body.action || '').trim();
  const details = (body.details || '').trim();

  if (!action || !details) {
    return NextResponse.json({ error: 'Action and details are required' }, { status: 400 });
  }

  const portal: PortalType =
    guard.actor.portal === 'admin' && body.portal && VALID_PORTALS.includes(body.portal)
      ? body.portal
      : guard.actor.portal;

  const log = await appendStaffLog({
    actorUsername: guard.actor.username,
    actorName: guard.actor.displayName,
    portal,
    category,
    action,
    details,
    targetRef: body.targetRef,
  });

  return NextResponse.json({ log }, { status: 201 });
}
