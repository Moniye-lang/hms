import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { requirePortalSession } from '@/server/portalGuard';

const ADMIN_ESCALATION_MS = 24 * 60 * 60 * 1000;

export async function GET(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  await db.ensureLoaded(true);

  const now = Date.now();
  const isAdminSession = guard.actor.portal === 'admin';

  const pending = db.bookings
    .filter((b) => {
      if (b.status !== 'pending') return false;
      // Admin ONLY receives pending reservations that have gone unattended for 24+ hours
      if (isAdminSession) {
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
    { pending, escalationOnly: isAdminSession },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
