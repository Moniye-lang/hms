import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { requirePortalSession } from '@/server/portalGuard';

export async function GET(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  await db.ensureLoaded(true);

  const pending = db.bookings
    .filter((b) => b.status === 'pending')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(({ manageTokenHash: _h, manageToken: _t, ...safe }) => {
      const rt = db.roomTypes.find((t) => t.id === safe.roomTypeId);
      return {
        ...safe,
        roomTypeName: rt?.name || 'Suite',
      };
    });

  return NextResponse.json(
    { pending },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
