import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { hashToken } from '@/server/auth';

export async function GET(req: Request) {
  await db.ensureLoaded(true);
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');
  if (!token) {
    return NextResponse.json({ error: 'Manage token is required' }, { status: 400 });
  }

  const tokenHash = hashToken(token);
  const booking = db.bookings.find((b) => b.manageTokenHash === tokenHash);
  if (!booking) {
    return NextResponse.json({ error: 'Invalid or expired manage token' }, { status: 404 });
  }

  const roomType = db.roomTypes.find((rt) => rt.id === booking.roomTypeId);
  const room = booking.roomId ? db.rooms.find((r) => r.id === booking.roomId) : null;
  const digitalKey = db.digitalKeys.find((k) => k.bookingId === booking.id && !k.revokedAt) || null;
  const checkinDetail = db.checkinDetails.find((c) => c.bookingId === booking.id) || null;

  const { manageTokenHash: _hidden, manageToken: _hiddenRaw, ...safeBooking } = booking;
  return NextResponse.json(
    {
      booking: safeBooking,
      roomType,
      room,
      digitalKey,
      checkinDetail,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
