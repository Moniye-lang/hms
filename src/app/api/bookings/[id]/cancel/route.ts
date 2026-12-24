import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { hashToken } from '@/server/auth';
import { emailProvider, buildCancellationEmail } from '@/server/email';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { token } = body || {};
  if (!token) {
    return NextResponse.json({ error: 'Manage token is required' }, { status: 400 });
  }

  await db.ensureLoaded(true);
  const tokenHash = hashToken(token);
  const booking = db.bookings.find((b) => b.id === params.id && b.manageTokenHash === tokenHash);
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found or invalid token' }, { status: 404 });
  }
  if (booking.status === 'cancelled') {
    return NextResponse.json({ error: 'Booking is already cancelled' }, { status: 400 });
  }

  const freeHours = Number(process.env.FREE_CANCELLATION_HOURS || '48');
  const lateFeePercent = Number(process.env.LATE_CANCELLATION_FEE_PERCENT || '50');
  const hoursUntilCheckIn = (new Date(booking.checkIn).getTime() - Date.now()) / (1000 * 60 * 60);
  const isFree = hoursUntilCheckIn >= freeHours;
  const refundAmount = isFree
    ? booking.totalPrice
    : Math.round(booking.totalPrice * ((100 - lateFeePercent) / 100));

  booking.status = 'cancelled';
  const heldRoom = db.rooms.find(
    (r) =>
      (booking.roomId && r.id === booking.roomId) ||
      (booking.roomNumber && r.roomNumber === booking.roomNumber)
  );
  if (heldRoom && (heldRoom.status === 'occupied' || heldRoom.status === 'reserved')) {
    heldRoom.status = 'available';
  }

  // Revoke any active digital keys
  db.digitalKeys.forEach((k) => {
    if (k.bookingId === booking.id && !k.revokedAt) {
      k.revokedAt = new Date().toISOString();
      db.logAudit('system', 'DIGITAL_KEY_REVOKED', k.id);
    }
  });

  db.logAudit('guest', 'BOOKING_CANCELLED', booking.reference);
  await db.persistAsync();
  await emailProvider.send(
    buildCancellationEmail({
      to: booking.guestEmail,
      guestName: booking.guestName,
      reference: booking.reference,
      refundAmount,
    })
  );

  const { manageTokenHash: _hidden, ...safeBooking } = booking;
  return NextResponse.json({
    booking: safeBooking,
    refundAmount,
    cancellationPolicyApplied: isFree ? 'free_cancellation' : 'late_cancellation_fee',
  });
}
