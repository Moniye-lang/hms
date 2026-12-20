import { NextResponse } from 'next/server';
import { db, calculateAvailabilityForType } from '@/server/db';
import { hashToken } from '@/server/auth';
import { emailProvider, buildModificationEmail } from '@/server/email';

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { token, checkIn, checkOut } = body || {};
  if (!token || !checkIn || !checkOut || checkOut <= checkIn) {
    return NextResponse.json({ error: 'Valid token, checkIn, and checkOut are required' }, { status: 400 });
  }

  const tokenHash = hashToken(token);

  const result = await db.withBookingLock(async () => {
    const booking = db.bookings.find((b) => b.id === params.id && b.manageTokenHash === tokenHash);
    if (!booking) {
      return { error: 'Booking not found or invalid token', status: 404 as const };
    }
    if (booking.status === 'cancelled' || booking.status === 'checked_out') {
      return { error: 'Cannot modify a cancelled or completed booking', status: 400 as const };
    }

    const calc = calculateAvailabilityForType({
      roomTypeId: booking.roomTypeId,
      checkIn,
      checkOut,
    });
    if (!calc || calc.availableCount < 1) {
      return { error: 'Selected new dates are not available', status: 409 as const };
    }

    booking.checkIn = checkIn;
    booking.checkOut = checkOut;
    booking.totalPrice = calc.totalPrice;
    db.logAudit('guest', 'BOOKING_MODIFIED', booking.reference);

    await emailProvider.send(
      buildModificationEmail({
        to: booking.guestEmail,
        guestName: booking.guestName,
        reference: booking.reference,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        totalPrice: booking.totalPrice,
      })
    );

    const { manageTokenHash: _hidden, ...safeBooking } = booking;
    return { booking: safeBooking, status: 200 as const };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ booking: result.booking });
}
