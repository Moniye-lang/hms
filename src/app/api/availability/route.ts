import { NextResponse } from 'next/server';
import { db, calculateAvailabilityForType } from '@/server/db';

export async function GET(req: Request) {
  await db.ensureLoaded(true);
  const { searchParams } = new URL(req.url);
  const checkIn = searchParams.get('checkIn');
  const checkOut = searchParams.get('checkOut');
  const guests = Number(searchParams.get('guests') || '1');

  if (!checkIn || !checkOut || checkOut <= checkIn || isNaN(guests) || guests < 1) {
    return NextResponse.json(
      { error: 'Valid checkIn, checkOut (after checkIn), and guests (>= 1) are required' },
      { status: 400 }
    );
  }

  const results = db.roomTypes
    .filter((rt) => rt.capacity >= guests)
    .map((rt) => {
      const calc = calculateAvailabilityForType({ roomTypeId: rt.id, checkIn, checkOut });
      return {
        roomType: rt,
        availableCount: calc?.availableCount ?? 0,
        pricePerNight: calc?.pricePerNight ?? rt.basePrice,
        totalPrice: calc?.totalPrice ?? 0,
        nights: calc?.nights ?? 1,
      };
    })
    .filter((item) => item.availableCount > 0);

  return NextResponse.json({ checkIn, checkOut, guests, availableRoomTypes: results });
}
