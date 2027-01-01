import { NextResponse } from 'next/server';
import type { PortalType } from '@/server/portalAuth';
import {
  listPortalAccounts,
  createPortalAccount,
  updatePortalAccountPassword,
  updatePortalAccountDetails,
  deletePortalAccount,
} from '@/server/portalAccounts';
import { requirePortalSession } from '@/server/portalGuard';
import { appendStaffLog } from '@/server/staffLogs';

const VALID_ROLES: PortalType[] = ['admin', 'room_staff', 'stock_staff', 'menu_admin'];

const ROLE_TEXT: Record<PortalType, string> = {
  admin: 'Admin',
  room_staff: 'Room Staff',
  stock_staff: 'Stock Staff',
  menu_admin: 'Menu Admin',
};

export async function GET(req: Request) {
  const guard = await requirePortalSession(req, ['admin']);
  if (!guard.ok) return guard.response;

  const accounts = await listPortalAccounts();
  return NextResponse.json(
    { accounts },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(req: Request) {
  const guard = await requirePortalSession(req, ['admin']);
  if (!guard.ok) return guard.response;

  let body: { username?: string; displayName?: string; role?: PortalType; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.role || !VALID_ROLES.includes(body.role)) {
    return NextResponse.json(
      { error: 'Valid role (admin, room_staff, stock_staff, menu_admin) is required' },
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

  await appendStaffLog({
    actorUsername: guard.actor.username,
    actorName: guard.actor.displayName,
    portal: 'admin',
    category: 'account',
    action: 'Created Portal Login',
    details: `Created ${ROLE_TEXT[created.account.role]} login for ${created.account.displayName} (@${created.account.username}).`,
    targetRef: created.account.username,
  });

  return NextResponse.json({ account: created.account }, { status: 201 });
}

export async function PATCH(req: Request) {
  const guard = await requirePortalSession(req, ['admin']);
  if (!guard.ok) return guard.response;

  let body: {
    id?: string;
    newPassword?: string;
    displayName?: string;
    username?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const hasPasswordUpdate = typeof body.newPassword === 'string' && body.newPassword.length > 0;
  const hasProfileUpdate =
    typeof body.displayName === 'string' || typeof body.username === 'string';

  if (!body.id || (!hasPasswordUpdate && !hasProfileUpdate)) {
    return NextResponse.json(
      { error: 'Account id and either displayName/username or newPassword are required' },
      { status: 400 }
    );
  }

  const allBefore = await listPortalAccounts();
  const target = allBefore.find((a) => a.id === body.id);

  let updatedAccount = target || null;

  if (hasProfileUpdate) {
    const profileResult = await updatePortalAccountDetails(body.id, {
      displayName: body.displayName,
      username: body.username,
    });
    if (!profileResult.ok) {
      return NextResponse.json({ error: profileResult.error }, { status: 400 });
    }
    updatedAccount = profileResult.account;

    await appendStaffLog({
      actorUsername: guard.actor.username,
      actorName: guard.actor.displayName,
      portal: 'admin',
      category: 'account',
      action: 'Updated Staff Account Name',
      details: target
        ? `Updated ${ROLE_TEXT[target.role]} account from "${target.displayName}" (@${target.username}) to "${profileResult.account.displayName}" (@${profileResult.account.username}).`
        : `Updated account name to "${profileResult.account.displayName}" (@${profileResult.account.username}).`,
      targetRef: profileResult.account.username,
    });
  }

  if (hasPasswordUpdate && body.newPassword) {
    const updated = await updatePortalAccountPassword(body.id, body.newPassword);
    if (!updated.ok) {
      return NextResponse.json({ error: updated.error }, { status: 400 });
    }

    await appendStaffLog({
      actorUsername: guard.actor.username,
      actorName: guard.actor.displayName,
      portal: 'admin',
      category: 'account',
      action: 'Reset Account Password',
      details: updatedAccount
        ? `Reset password & revoked old sessions for ${updatedAccount.displayName} (@${updatedAccount.username}, ${ROLE_TEXT[updatedAccount.role]}).`
        : `Reset password for account ${body.id}.`,
      targetRef: updatedAccount?.username || body.id,
    });
  }

  return NextResponse.json({ ok: true, account: updatedAccount });
}

export async function DELETE(req: Request) {
  const guard = await requirePortalSession(req, ['admin']);
  if (!guard.ok) return guard.response;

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

  await appendStaffLog({
    actorUsername: guard.actor.username,
    actorName: guard.actor.displayName,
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
