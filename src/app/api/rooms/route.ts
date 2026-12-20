import { NextResponse } from 'next/server';
import { db } from '@/server/db';

export async function GET() {
  const roomsWithTypes = db.rooms.map((room) => {
    const roomType = db.roomTypes.find((rt) => rt.id === room.roomTypeId);
    return {
      ...room,
      roomType,
    };
  });

  return NextResponse.json({
    roomTypes: db.roomTypes,
    rooms: roomsWithTypes,
  });
}
