import { NextResponse } from 'next/server';
import { db, type DbRoomStatus } from '@/server/db';

function mapToDbRoomStatus(raw: string): DbRoomStatus | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'available') return 'available';
  if (normalized === 'reserved') return 'reserved';
  if (normalized === 'occupied') return 'occupied';
  if (normalized === 'cleaning') return 'cleaning';
  if (normalized === 'maintenance' || normalized === 'out_of_service' || normalized === 'out_of_order') {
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
    return NextResponse.json({ room, roomType }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  }

  const roomType = db.roomTypes.find((rt) => rt.id === params.id);
  if (roomType) {
    const units = db.rooms.filter((r) => r.roomTypeId === roomType.id);
    return NextResponse.json({ roomType, rooms: units }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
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

  const updated = await db.withBookingLock(async () => {
    const room = db.rooms.find((r) => r.id === params.id || r.roomNumber === params.id);
    if (!room) return null;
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

    db.logAudit('room_staff', 'ROOM_STATUS_SYNCED', `Room ${room.roomNumber} -> ${nextStatus}`);
    return room;
  });

  if (!updated) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  }

  return NextResponse.json({ room: updated });
}
