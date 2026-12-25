import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
  type PortalType,
} from '@/server/portalAuth';
import {
  listPortalAccounts,
  findPortalAccountByUsername,
  createPortalAccount,
  updatePortalAccountPassword,
  deletePortalAccount,
} from '@/server/portalAccounts';
import { appendStaffLog } from '@/server/staffLogs';

const VALID_ROLES: PortalType[] = ['admin', 'room_staff', 'stock_staff'];

const ROLE_TEXT: Record<PortalType, string> = {
  admin: 'Admin',
  room_staff: 'Room Staff',
  stock_staff: 'Stock Staff',
};

function requireAdmin(req: Request) {
  const token = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(token);
  if (!session || session.portal !== 'admin') {
    return null;
  }
  return session;
}

export async function GET(req: Request) {
  if (!requireAdmin(req)) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  const accounts = await listPortalAccounts();
  return NextResponse.json({ accounts }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}

export async function POST(req: Request) {
  const adminSession = requireAdmin(req);
  if (!adminSession) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  let body: { username?: string; displayName?: string; role?: PortalType; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.role || !VALID_ROLES.includes(body.role)) {
    return NextResponse.json(
      { error: 'Valid role (admin, room_staff, stock_staff) is required' },
      { status: 400 }
    );
  }

  const created = await createPortalAccount({
    username: body.username || '',
    displayName: body.displayName || body.username || '',
    role: body.role,
    password: body.password || '',
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  const actor = await findPortalAccountByUsername(adminSession.username);
  await appendStaffLog({
    actorUsername: adminSession.username,
    actorName: actor?.displayName || adminSession.username,
    portal: 'admin',
    category: 'account',
    action: 'Created Portal Login',
    details: `Created ${ROLE_TEXT[created.account.role]} login for ${created.account.displayName} (@${created.account.username}).`,
    targetRef: created.account.username,
  });

  return NextResponse.json({ account: created.account }, { status: 201 });
}

export async function PATCH(req: Request) {
  const adminSession = requireAdmin(req);
  if (!adminSession) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  let body: { id?: string; newPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body.id || !body.newPassword) {
    return NextResponse.json({ error: 'Account id and newPassword are required' }, { status: 400 });
  }

  const allBefore = await listPortalAccounts();
  const target = allBefore.find((a) => a.id === body.id);

  const updated = await updatePortalAccountPassword(body.id, body.newPassword);
  if (!updated.ok) {
    return NextResponse.json({ error: updated.error }, { status: 400 });
  }

  const actor = await findPortalAccountByUsername(adminSession.username);
  await appendStaffLog({
    actorUsername: adminSession.username,
    actorName: actor?.displayName || adminSession.username,
    portal: 'admin',
    category: 'account',
    action: 'Reset Account Password',
    details: target
      ? `Reset password for ${target.displayName} (@${target.username}, ${ROLE_TEXT[target.role]}).`
      : `Reset password for account ${body.id}.`,
    targetRef: target?.username || body.id,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const adminSession = requireAdmin(req);
  if (!adminSession) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  let body: { id?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body.id) {
    return NextResponse.json({ error: 'Account id is required' }, { status: 400 });
  }

  const allBefore = await listPortalAccounts();
  const target = allBefore.find((a) => a.id === body.id);

  const removed = await deletePortalAccount(body.id);
  if (!removed.ok) {
    return NextResponse.json({ error: removed.error }, { status: 400 });
  }

  const actor = await findPortalAccountByUsername(adminSession.username);
  await appendStaffLog({
    actorUsername: adminSession.username,
    actorName: actor?.displayName || adminSession.username,
    portal: 'admin',
    category: 'account',
    action: 'Deleted Portal Login',
    details: target
      ? `Removed ${ROLE_TEXT[target.role]} login for ${target.displayName} (@${target.username}).`
      : `Removed portal account ${body.id}.`,
    targetRef: target?.username || body.id,
  });

  return NextResponse.json({ ok: true });
}
