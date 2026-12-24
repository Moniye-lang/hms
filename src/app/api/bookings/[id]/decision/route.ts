import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { generateManageToken, hashToken } from '@/server/auth';
import {
  emailProvider,
  buildBookingConfirmationEmail,
  buildRejectionEmail,
  getPublicBaseUrl,
} from '@/server/email';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  let body: { decision?: 'accept' | 'reject'; reason?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const decision = body?.decision;
  if (decision !== 'accept' && decision !== 'reject') {
    return NextResponse.json(
      { error: 'Decision must be either "accept" or "reject"' },
      { status: 400 }
    );
  }

  const result = await db.withBookingLock(async () => {
    const booking = db.bookings.find(
      (b) => b.id === params.id || b.reference.toUpperCase() === params.id.toUpperCase()
    );
    if (!booking) {
      return { error: 'Booking not found', status: 404 as const };
    }

    const rt = db.roomTypes.find((t) => t.id === booking.roomTypeId);
    const roomTypeName = rt?.name || 'Suite';
    const baseUrl = getPublicBaseUrl(req);

    if (decision === 'accept') {
      booking.status = 'confirmed';
      let tokenForEmail = booking.manageToken;
      if (!tokenForEmail) {
        tokenForEmail = generateManageToken();
        booking.manageToken = tokenForEmail;
        booking.manageTokenHash = hashToken(tokenForEmail);
      }

      db.logAudit('room_staff', 'BOOKING_PAYMENT_CONFIRMED', booking.reference);

      await emailProvider.send(
        buildBookingConfirmationEmail({
          to: booking.guestEmail,
          guestName: booking.guestName,
          reference: booking.reference,
          roomTypeName: booking.roomNumber
            ? `${roomTypeName} (Room ${booking.roomNumber})`
            : roomTypeName,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          totalPrice: booking.totalPrice,
          manageUrl: `${baseUrl}/manage?token=${tokenForEmail}`,
        })
      );

      const { manageTokenHash: _h, manageToken: _t, ...safeBooking } = booking;
      return { booking: safeBooking, emailSent: 'confirmation' as const, status: 200 as const };
    } else {
      booking.status = 'cancelled';
      booking.rejectionReason =
        body.reason?.trim() || 'Bank transfer could not be verified by front desk.';

      // Release the held room back to available immediately
      const heldRoom = db.rooms.find(
        (r) =>
          (booking.roomId && r.id === booking.roomId) ||
          (booking.roomNumber && r.roomNumber === booking.roomNumber)
      );
      if (heldRoom && (heldRoom.status === 'reserved' || heldRoom.status === 'occupied')) {
        heldRoom.status = 'available';
      }

      db.logAudit('room_staff', 'BOOKING_PAYMENT_REJECTED', booking.reference);

      await emailProvider.send(
        buildRejectionEmail({
          to: booking.guestEmail,
          guestName: booking.guestName,
          reference: booking.reference,
          roomTypeName: booking.roomNumber
            ? `${roomTypeName} (Room ${booking.roomNumber})`
            : roomTypeName,
          totalPrice: booking.totalPrice,
          reason: booking.rejectionReason,
        })
      );

      const { manageTokenHash: _h, manageToken: _t, ...safeBooking } = booking;
      return { booking: safeBooking, emailSent: 'rejection' as const, status: 200 as const };
    }
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    booking: result.booking,
    emailSent: result.emailSent,
  });
}
