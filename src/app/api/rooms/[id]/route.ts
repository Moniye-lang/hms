import { NextResponse } from 'next/server';
import { db, type DbRoomStatus } from '@/server/db';
import { requirePortalSession } from '@/server/portalGuard';
import { appendStaffLog } from '@/server/staffLogs';
import {
  emailProvider,
  buildCheckoutAppreciationEmail,
  getPublicBaseUrl,
} from '@/server/email';

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapToDbRoomStatus(raw: string): DbRoomStatus | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'available') return 'available';
  if (normalized === 'reserved') return 'reserved';
  if (normalized === 'occupied') return 'occupied';
  if (normalized === 'cleaning') return 'cleaning';
  if (
    normalized === 'maintenance' ||
    normalized === 'out_of_service' ||
    normalized === 'out_of_order'
  ) {
    return 'maintenance';
  }
  return null;
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  await db.ensureLoaded(true);
  const room = db.rooms.find((r) => r.id === params.id || r.roomNumber === params.id);
  if (room) {
    const roomType = db.roomTypes.find((rt) => rt.id === room.roomTypeId);
    return NextResponse.json(
      { room, roomType },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }

  const roomType = db.roomTypes.find((rt) => rt.id === params.id);
  if (roomType) {
    const units = db.rooms.filter((r) => r.roomTypeId === roomType.id);
    return NextResponse.json(
      { roomType, rooms: units },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }

  return NextResponse.json({ error: 'Room or room type not found' }, { status: 404 });
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  let body: { status?: string; occupancyStatus?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const nextStatus = mapToDbRoomStatus(body.status || body.occupancyStatus || '');
  if (!nextStatus) {
    return NextResponse.json({ error: 'Invalid room status' }, { status: 400 });
  }

  const actorUsername = guard.actor.username;
  const actorName = guard.actor.displayName;
  const bookAgainUrl = `${getPublicBaseUrl(req)}/booking`;

  const updated = await db.withBookingLock(async () => {
    const room = db.rooms.find((r) => r.id === params.id || r.roomNumber === params.id);
    if (!room) return null;
    const prevStatus = room.status;
    room.status = nextStatus;

    const rt = db.roomTypes.find((t) => t.id === room.roomTypeId);
    const roomTypeName = rt?.name || 'Suite';
    const thankedGuests: Array<{ guestName: string; guestEmail: string; reference: string }> = [];

    // When staff explicitly marks a room AVAILABLE, clear any active booking holding that room
    // and send a one-time appreciation email to checked-out confirmed/in-house guests
    if (nextStatus === 'available') {
      for (const b of db.bookings) {
        const matchesRoom =
          b.roomId === room.id ||
          (b.roomNumber && b.roomNumber.toLowerCase() === room.roomNumber.toLowerCase()) ||
          (!b.roomId && !b.roomNumber && b.roomTypeId === room.roomTypeId);

        if (
          matchesRoom &&
          (b.status === 'pending' ||
            b.status === 'confirmed' ||
            b.status === 'pre_checked_in' ||
            b.status === 'checked_in')
        ) {
          const wasConfirmedOrInHouse =
            b.status === 'confirmed' ||
            b.status === 'pre_checked_in' ||
            b.status === 'checked_in';
          b.status = 'checked_out';

          if (
            prevStatus !== 'available' &&
            wasConfirmedOrInHouse &&
            !b.appreciationEmailSentAt &&
            VALID_EMAIL_RE.test((b.guestEmail || '').trim())
          ) {
            const emailTo = b.guestEmail.trim().toLowerCase();
            await emailProvider.send(
              buildCheckoutAppreciationEmail({
                to: emailTo,
                guestName: b.guestName || 'Valued Guest',
                reference: b.reference,
                roomLabel: `${roomTypeName} (Room ${room.roomNumber})`,
                checkIn: b.checkIn,
                checkOut: b.checkOut,
                bookAgainUrl,
              })
            );
            b.appreciationEmailSentAt = new Date().toISOString();
            db.logAudit(actorUsername, 'CHECKOUT_APPRECIATION_EMAIL_SENT', b.reference);
            thankedGuests.push({
              guestName: b.guestName,
              guestEmail: emailTo,
              reference: b.reference,
            });
          }
        }
      }
    }

    db.logAudit(actorUsername, 'ROOM_STATUS_SYNCED', `Room ${room.roomNumber} -> ${nextStatus}`);
    return { room, prevStatus, roomTypeName, thankedGuests };
  });

  if (!updated) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  }

  const actionLabel =
    nextStatus === 'available'
      ? 'Marked Room Available'
      : nextStatus === 'occupied'
      ? 'Marked Room Booked / Occupied'
      : nextStatus === 'reserved'
      ? 'Marked Room Reserved'
      : nextStatus === 'maintenance'
      ? 'Marked Room Out of Service'
      : 'Updated Room Status';

  const thankYouSuffix =
    updated.thankedGuests.length > 0
      ? ` Appreciation email sent to ${updated.thankedGuests.map((g) => g.guestEmail).join(', ')}.`
      : '';

  await appendStaffLog({
    actorUsername,
    actorName,
    portal: 'room_staff',
    category: 'room',
    action: actionLabel,
    details: `Room ${updated.room.roomNumber} (${updated.roomTypeName}) changed from ${updated.prevStatus.toUpperCase()} to ${nextStatus.toUpperCase()}.${thankYouSuffix}`,
    targetRef: `Room ${updated.room.roomNumber}`,
  });

  return NextResponse.json({
    room: updated.room,
    appreciationEmailsSent: updated.thankedGuests.length,
  });
}
