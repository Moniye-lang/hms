import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { generateManageToken, hashToken } from '@/server/auth';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
} from '@/server/portalAuth';
import { findPortalAccountByUsername } from '@/server/portalAccounts';
import { appendStaffLog } from '@/server/staffLogs';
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

  // Resolve signed-in staff actor for audit log
  const token = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(token);
  const account = session ? await findPortalAccountByUsername(session.username) : null;
  const actorUsername = session?.username || 'room_staff';
  const actorName = account?.displayName || session?.username || 'Room Staff';

  const result = await db.withBookingLock(async () => {
    const booking = db.bookings.find(
      (b) => b.id === params.id || b.reference.toUpperCase() === params.id.toUpperCase()
    );
    if (!booking) {
      return { error: 'Booking not found', status: 404 as const };
    }

    const rt = db.roomTypes.find((t) => t.id === booking.roomTypeId);
    const roomTypeName = rt?.name || 'Suite';
    const roomDisplay = booking.roomNumber
      ? `${roomTypeName} (Room ${booking.roomNumber})`
      : roomTypeName;
    const baseUrl = getPublicBaseUrl(req);

    if (decision === 'accept') {
      booking.status = 'confirmed';
      let tokenForEmail = booking.manageToken;
      if (!tokenForEmail) {
        tokenForEmail = generateManageToken();
        booking.manageToken = tokenForEmail;
        booking.manageTokenHash = hashToken(tokenForEmail);
      }

      db.logAudit(actorUsername, 'BOOKING_PAYMENT_CONFIRMED', booking.reference);

      await emailProvider.send(
        buildBookingConfirmationEmail({
          to: booking.guestEmail,
          guestName: booking.guestName,
          reference: booking.reference,
          roomTypeName: roomDisplay,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          totalPrice: booking.totalPrice,
          manageUrl: `${baseUrl}/manage?token=${tokenForEmail}`,
        })
      );

      const { manageTokenHash: _h, manageToken: _t, ...safeBooking } = booking;
      return {
        booking: safeBooking,
        roomDisplay,
        emailSent: 'confirmation' as const,
        status: 200 as const,
      };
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

      db.logAudit(actorUsername, 'BOOKING_PAYMENT_REJECTED', booking.reference);

      await emailProvider.send(
        buildRejectionEmail({
          to: booking.guestEmail,
          guestName: booking.guestName,
          reference: booking.reference,
          roomTypeName: roomDisplay,
          totalPrice: booking.totalPrice,
          reason: booking.rejectionReason,
        })
      );

      const { manageTokenHash: _h, manageToken: _t, ...safeBooking } = booking;
      return {
        booking: safeBooking,
        roomDisplay,
        rejectionReason: booking.rejectionReason,
        emailSent: 'rejection' as const,
        status: 200 as const,
      };
    }
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await appendStaffLog({
    actorUsername,
    actorName,
    portal: 'room_staff',
    category: 'booking',
    action: decision === 'accept' ? 'Confirmed Bank Transfer' : 'Rejected Reservation',
    details:
      decision === 'accept'
        ? `Confirmed ₦${result.booking.totalPrice.toLocaleString()} transfer for ${result.booking.guestName} · ${result.roomDisplay} (${result.booking.checkIn} to ${result.booking.checkOut}). Confirmation email sent.`
        : `Rejected booking for ${result.booking.guestName} · ${result.roomDisplay}. Reason: ${result.rejectionReason}. Room released.`,
    targetRef: result.booking.reference,
  });

  return NextResponse.json({
    booking: result.booking,
    emailSent: result.emailSent,
  });
}
