import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { requirePortalSession } from '@/server/portalGuard';
import { sendStaffPushNotification } from '@/server/webPush';

const ADMIN_ESCALATION_MS = 24 * 60 * 60 * 1000;

export async function GET(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  await db.ensureLoaded(true);

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope');
  const now = Date.now();

  // Room Staff (/room-staff) ALWAYS sees all pending reservations immediately (even if opened by an Admin).
  // Admin scope (Admin dashboard / global watcher when signed in as Admin) ONLY receives pending bookings
  // that have gone unattended for 24+ hours.
  const applyAdmin24hFilter =
    scope === 'admin' || (scope !== 'room_staff' && guard.actor.portal === 'admin');

  const escalatedToPush: Array<{
    reference: string;
    guestName: string;
    roomText: string;
    totalPrice: number;
    hours: number;
  }> = [];

  for (const b of db.bookings) {
    if (b.status !== 'pending' || b.adminEscalationPushSentAt) continue;
    const createdMs = new Date(b.createdAt).getTime();
    if (Number.isFinite(createdMs) && now - createdMs >= ADMIN_ESCALATION_MS) {
      b.adminEscalationPushSentAt = new Date().toISOString();
      const rt = db.roomTypes.find((t) => t.id === b.roomTypeId);
      escalatedToPush.push({
        reference: b.reference,
        guestName: b.guestName,
        roomText: b.roomNumber ? `Room ${b.roomNumber} (${rt?.name || 'Suite'})` : rt?.name || 'Suite',
        totalPrice: b.totalPrice,
        hours: Math.floor((now - createdMs) / (60 * 60 * 1000)),
      });
    }
  }

  if (escalatedToPush.length > 0) {
    await db.persistAsync();
    for (const esc of escalatedToPush) {
      void sendStaffPushNotification({
        title: `Overdue Reservation (${esc.hours}h+) — ${esc.reference}`,
        body: `${esc.guestName} · ${esc.roomText} · ₦${Number(esc.totalPrice || 0).toLocaleString('en-NG')} is still awaiting verification.`,
        url: '/admin/reservations',
        tag: `admin-escalation-${esc.reference}`,
        targetPortal: 'admin',
      });
    }
  }

  const pending = db.bookings
    .filter((b) => {
      if (b.status !== 'pending') return false;
      if (applyAdmin24hFilter) {
        const createdMs = new Date(b.createdAt).getTime();
        if (!Number.isFinite(createdMs) || now - createdMs < ADMIN_ESCALATION_MS) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(({ manageTokenHash: _h, manageToken: _t, ...safe }) => {
      const rt = db.roomTypes.find((t) => t.id === safe.roomTypeId);
      const createdMs = new Date(safe.createdAt).getTime();
      const ageMs = Number.isFinite(createdMs) ? Math.max(0, now - createdMs) : 0;
      return {
        ...safe,
        roomTypeName: rt?.name || 'Suite',
        ageMs,
        unattendedHours: Math.floor(ageMs / (60 * 60 * 1000)),
      };
    });

  return NextResponse.json(
    { pending, escalationOnly: applyAdmin24hFilter },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
