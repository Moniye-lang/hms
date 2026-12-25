import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
  type PortalType,
} from '@/server/portalAuth';
import { findPortalAccountByUsername } from '@/server/portalAccounts';
import {
  appendStaffLog,
  listStaffLogs,
  type StaffLogCategory,
} from '@/server/staffLogs';

const VALID_PORTALS: PortalType[] = ['admin', 'room_staff', 'stock_staff'];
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
  const token = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(token);
  if (!session) {
    return NextResponse.json({ error: 'Staff authentication required' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const portalParam = searchParams.get('portal') as PortalType | null;
  const categoryParam = searchParams.get('category') as StaffLogCategory | null;
  const search = searchParams.get('search') || undefined;
  const limitRaw = Number(searchParams.get('limit') || '200');
  const limit = Number.isFinite(limitRaw) ? limitRaw : 200;

  // Admin can inspect all portals or filter by one; staff members are scoped to their portal
  const effectivePortal: PortalType | undefined =
    session.portal === 'admin'
      ? portalParam && VALID_PORTALS.includes(portalParam)
        ? portalParam
        : undefined
      : session.portal;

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
        username: session.username,
        portal: session.portal,
      },
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(req: Request) {
  const token = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(token);
  if (!session) {
    return NextResponse.json({ error: 'Staff authentication required' }, { status: 401 });
  }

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
    session.portal === 'admin' && body.portal && VALID_PORTALS.includes(body.portal)
      ? body.portal
      : session.portal;

  const account = await findPortalAccountByUsername(session.username);
  const log = await appendStaffLog({
    actorUsername: session.username,
    actorName: account?.displayName || session.username,
    portal,
    category,
    action,
    details,
    targetRef: body.targetRef,
  });

  return NextResponse.json({ log }, { status: 201 });
}
