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

  await savePushSubscription({
    endpoint: sub.endpoint,
    expirationTime: sub.expirationTime ?? null,
    keys: {
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
    // Respect explicit room_staff subscription clicked from /room-staff even when signed in as admin
    portal: body.portal === 'room_staff' ? 'room_staff' : guard.actor.portal || 'room_staff',
  });

  if (body.sendTest) {
    await sendStaffPushNotification({
      title: 'Background Alerts Enabled — Paramount Place',
      body: 'You will now receive instant room reservation alerts with sound even when this page is closed.',
      url: '/room-staff',
      tag: 'paramount-test-push',
    });
  }

  return NextResponse.json({ ok: true });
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
