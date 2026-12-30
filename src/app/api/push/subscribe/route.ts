import { NextResponse } from 'next/server';
import {
  savePushSubscription,
  removePushSubscription,
  isWebPushConfigured,
  sendStaffPushNotification,
} from '@/server/webPush';
import { requirePortalSession } from '@/server/portalGuard';

export async function GET(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  return NextResponse.json(
    {
      configured: isWebPushConfigured(),
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  let body: {
    subscription?: {
      endpoint?: string;
      expirationTime?: number | null;
      keys?: { p256dh?: string; auth?: string };
    };
    portal?: string;
    sendTest?: boolean;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const sub = body?.subscription;
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    return NextResponse.json({ error: 'Invalid push subscription object' }, { status: 400 });
  }

  const resolvedPortal =
    body.portal === 'admin' && guard.actor.portal === 'admin'
      ? 'admin'
      : body.portal === 'room_staff'
      ? 'room_staff'
      : guard.actor.portal === 'admin'
      ? 'admin'
      : 'room_staff';

  await savePushSubscription({
    endpoint: sub.endpoint,
    expirationTime: sub.expirationTime ?? null,
    keys: {
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
    portal: resolvedPortal,
  });

  if (body.sendTest) {
    const isAdminTest = resolvedPortal === 'admin';
    await sendStaffPushNotification({
      title: isAdminTest
        ? 'Admin Notifications Active — Paramount Place'
        : 'Background Alerts Enabled — Paramount Place',
      body: isAdminTest
        ? 'You will receive staff reports and 24h+ escalated reservation alerts even when Paramount Admin is closed.'
        : 'You will now receive instant room reservation alerts with sound even when this page is closed.',
      url: isAdminTest ? '/admin' : '/room-staff',
      tag: isAdminTest ? 'paramount-admin-test-push' : 'paramount-test-push',
      endpointOnly: sub.endpoint,
    });
  }

  return NextResponse.json({ ok: true, portal: resolvedPortal });
}

export async function DELETE(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  let body: { endpoint?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (body?.endpoint) {
    await removePushSubscription(body.endpoint);
  }
  return NextResponse.json({ ok: true });
}
