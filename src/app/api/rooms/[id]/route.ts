import { NextResponse } from 'next/server';
import { db, type DbRoomStatus } from '@/server/db';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
} from '@/server/portalAuth';
import { findPortalAccountByUsername } from '@/server/portalAccounts';
import { appendStaffLog } from '@/server/staffLogs';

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

  const token = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(token);
  const account = session ? await findPortalAccountByUsername(session.username) : null;
  const actorUsername = session?.username || 'room_staff';
  const actorName = account?.displayName || session?.username || 'Room Staff';

  const updated = await db.withBookingLock(async () => {
    const room = db.rooms.find((r) => r.id === params.id || r.roomNumber === params.id);
    if (!room) return null;
    const prevStatus = room.status;
    room.status = nextStatus;

    // When staff explicitly marks a room AVAILABLE, clear any stale active booking holding that room
    if (nextStatus === 'available') {
      for (const b of db.bookings) {
        const matchesRoom =
          b.roomId === room.id ||
          (b.roomNumber && b.roomNumber.toLowerCase() === room.roomNumber.toLowerCase()) ||
          (!b.roomId && b.roomTypeId === room.roomTypeId);
        if (matchesRoom && (b.status === 'pending' || b.status === 'confirmed')) {
          b.status = 'checked_out';
        }
      }
    }

    const rt = db.roomTypes.find((t) => t.id === room.roomTypeId);
    db.logAudit(actorUsername, 'ROOM_STATUS_SYNCED', `Room ${room.roomNumber} -> ${nextStatus}`);
    return { room, prevStatus, roomTypeName: rt?.name || 'Suite' };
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

  await appendStaffLog({
    actorUsername,
    actorName,
    portal: 'room_staff',
    category: 'room',
    action: actionLabel,
    details: `Room ${updated.room.roomNumber} (${updated.roomTypeName}) changed from ${updated.prevStatus.toUpperCase()} to ${nextStatus.toUpperCase()}.`,
    targetRef: `Room ${updated.room.roomNumber}`,
  });

  return NextResponse.json({ room: updated.room });
}
