import { NextResponse } from 'next/server';
import { db } from '@/server/db';

export async function GET() {
  await db.ensureLoaded(true);

  const roomsWithTypes = db.rooms.map((room) => {
    const roomType = db.roomTypes.find((rt) => rt.id === room.roomTypeId);
    return {
      ...room,
      roomType,
    };
  });

  return NextResponse.json(
    {
      roomTypes: db.roomTypes,
      rooms: roomsWithTypes,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
