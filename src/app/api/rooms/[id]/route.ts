import { NextResponse } from 'next/server';
import { db } from '@/server/db';

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const room = db.rooms.find((r) => r.id === params.id || r.roomNumber === params.id);
  if (room) {
    const roomType = db.roomTypes.find((rt) => rt.id === room.roomTypeId);
    return NextResponse.json({ room, roomType });
  }

  const roomType = db.roomTypes.find((rt) => rt.id === params.id);
  if (roomType) {
    const units = db.rooms.filter((r) => r.roomTypeId === roomType.id);
    return NextResponse.json({ roomType, rooms: units });
  }

  return NextResponse.json({ error: 'Room or room type not found' }, { status: 404 });
}
