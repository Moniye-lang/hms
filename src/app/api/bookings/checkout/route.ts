import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { requirePortalSession } from '@/server/portalGuard';
import { appendStaffLog } from '@/server/staffLogs';
import {
  emailProvider,
  buildCheckoutAppreciationEmail,
  getPublicBaseUrl,
} from '@/server/email';

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface CheckoutBody {
  bookingId?: string;
  reference?: string;
  stayId?: string;
  guestName?: string;
  guestEmail?: string;
  roomId?: string;
  roomNumber?: string;
  roomCategory?: string;
  checkIn?: string;
  checkOut?: string;
  receiptId?: string;
}

export async function POST(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff']);
  if (!guard.ok) return guard.response;

  let body: CheckoutBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const actorUsername = guard.actor.username;
  const actorName = guard.actor.displayName;
  const baseUrl = getPublicBaseUrl(req);
  const bookAgainUrl = `${baseUrl}/booking`;

  const result = await db.withBookingLock(async () => {
    const refUpper = body.reference?.trim().toUpperCase();
    const roomNumLower = body.roomNumber?.trim().toLowerCase();

    // 1. Try matching an existing backend booking by id, reference, or active room match
    let booking =
      db.bookings.find(
        (b) =>
          (body.bookingId && b.id === body.bookingId) ||
          (refUpper && b.reference.toUpperCase() === refUpper)
      ) || null;

    if (!booking && (body.roomId || roomNumLower)) {
      booking =
        db.bookings.find(
          (b) =>
            (b.status === 'confirmed' ||
              b.status === 'pre_checked_in' ||
              b.status === 'checked_in') &&
            ((body.roomId && b.roomId === body.roomId) ||
              (roomNumLower && b.roomNumber?.toLowerCase() === roomNumLower))
        ) || null;
    }

    // 2. Release physical room back to available in db.rooms
    const targetRoom =
      db.rooms.find(
        (r) =>
          (booking?.roomId && r.id === booking.roomId) ||
          (body.roomId && r.id === body.roomId) ||
          (booking?.roomNumber &&
            r.roomNumber.toLowerCase() === booking.roomNumber.toLowerCase()) ||
          (roomNumLower && r.roomNumber.toLowerCase() === roomNumLower)
      ) || null;

    if (targetRoom && targetRoom.status !== 'maintenance') {
      targetRoom.status = 'available';
    }

    // 3. Handle matched DB booking
    if (booking) {
      const wasActiveOrConfirmed =
        booking.status === 'confirmed' ||
        booking.status === 'pre_checked_in' ||
        booking.status === 'checked_in';

      if (booking.status !== 'cancelled') {
        booking.status = 'checked_out';
      }

      // Revoke any active digital keys
      db.digitalKeys.forEach((k) => {
        if (k.bookingId === booking!.id && !k.revokedAt) {
          k.revokedAt = new Date().toISOString();
          db.logAudit(actorUsername, 'DIGITAL_KEY_REVOKED', k.id);
        }
      });

      const rt = db.roomTypes.find((t) => t.id === booking!.roomTypeId);
      const roomTypeName = rt?.name || body.roomCategory || 'Suite';
      const resolvedRoomNum = booking.roomNumber || targetRoom?.roomNumber || body.roomNumber;
      const roomLabel = resolvedRoomNum
        ? `${roomTypeName} (Room ${resolvedRoomNum})`
        : roomTypeName;

      const emailTo = (booking.guestEmail || body.guestEmail || '').trim().toLowerCase();
      let emailSent = false;

      if (
        wasActiveOrConfirmed &&
        !booking.appreciationEmailSentAt &&
        VALID_EMAIL_RE.test(emailTo)
      ) {
        await emailProvider.send(
          buildCheckoutAppreciationEmail({
            to: emailTo,
            guestName: booking.guestName || body.guestName || 'Valued Guest',
            reference: booking.reference,
            roomLabel,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            bookAgainUrl,
          })
        );
        booking.appreciationEmailSentAt = new Date().toISOString();
        emailSent = true;
        db.logAudit(actorUsername, 'CHECKOUT_APPRECIATION_EMAIL_SENT', booking.reference);
      }

      db.logAudit(actorUsername, 'STAFF_CHECKOUT', booking.reference);

      return {
        emailSent,
        recipient: emailSent ? emailTo : undefined,
        guestName: booking.guestName,
        reference: booking.reference,
        roomLabel,
      };
    }

    // 4. Fallback for Walk-In / Front-Desk stays created locally without a db.bookings entry
    const emailTo = (body.guestEmail || '').trim().toLowerCase();
    const guestName = body.guestName?.trim() || 'Valued Guest';
    const dedupKey = (body.reference || body.stayId || `${emailTo}:${body.roomNumber || ''}`).trim();
    const alreadySent =
      Boolean(dedupKey) &&
      db.auditLogs.some(
        (log) =>
          log.action === 'CHECKOUT_APPRECIATION_EMAIL_SENT' && log.entity === dedupKey
      );

    const roomLabel = body.roomCategory
      ? body.roomNumber
        ? `${body.roomCategory} (Room ${body.roomNumber})`
        : body.roomCategory
      : body.roomNumber
      ? `Room ${body.roomNumber}`
      : undefined;

    let emailSent = false;
    if (VALID_EMAIL_RE.test(emailTo) && !alreadySent) {
      await emailProvider.send(
        buildCheckoutAppreciationEmail({
          to: emailTo,
          guestName,
          reference: body.reference?.trim() || undefined,
          roomLabel,
          checkIn: body.checkIn,
          checkOut: body.checkOut,
          bookAgainUrl,
        })
      );
      emailSent = true;
      db.logAudit(actorUsername, 'CHECKOUT_APPRECIATION_EMAIL_SENT', dedupKey || emailTo);
    }

    return {
      emailSent,
      recipient: emailSent ? emailTo : undefined,
      guestName,
      reference: body.reference?.trim() || body.receiptId,
      roomLabel,
    };
  });

  if (result.emailSent && result.recipient) {
    await appendStaffLog({
      actorUsername,
      actorName,
      portal: 'room_staff',
      category: 'booking',
      action: 'Sent Checkout Appreciation Email',
      details: `Sent thank-you email to ${result.guestName} (${result.recipient})${result.roomLabel ? ` after checking out of ${result.roomLabel}` : ''}.`,
      targetRef: result.reference || result.roomLabel,
    });
  }

  return NextResponse.json({
    ok: true,
    emailSent: result.emailSent,
    recipient: result.recipient,
  });
}
