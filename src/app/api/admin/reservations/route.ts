import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { verifyJwt } from '@/server/auth';
import { mockQrKeyProvider } from '@/server/keyProvider';
import {
  emailProvider,
  buildCheckoutAppreciationEmail,
  getPublicBaseUrl,
} from '@/server/email';

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireStaff(req: Request) {
  const cookieHeader = req.headers.get('cookie') || '';
  const match = cookieHeader.match(/paramount_staff_session=([^;]+)/);
  if (!match) return null;
  return verifyJwt(match[1]);
}

export async function GET(req: Request) {
  const staff = requireStaff(req);
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await db.ensureLoaded(true);

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get('status');

  const list = db.bookings
    .filter((b) => (statusFilter ? b.status === statusFilter : true))
    .map(({ manageTokenHash: _h, ...safe }) => safe);

  return NextResponse.json({ reservations: list });
}

export async function PATCH(req: Request) {
  const staff = requireStaff(req);
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { bookingId, action, roomId } = body || {};
  const bookAgainUrl = `${getPublicBaseUrl(req)}/booking`;

  const result = await db.withBookingLock(async () => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      return { error: 'Booking not found', status: 404 as const };
    }

    if (action === 'assign_room' && roomId) {
      const room = db.rooms.find((r) => r.id === roomId);
      if (!room) return { error: 'Room not found', status: 404 as const };

      // Revoke old keys on room change
      db.digitalKeys.forEach((k) => {
        if (k.bookingId === booking.id && !k.revokedAt) {
          k.revokedAt = new Date().toISOString();
          db.logAudit(staff.email, 'DIGITAL_KEY_REVOKED', k.id);
        }
      });

      booking.roomId = room.id;
      const key = await mockQrKeyProvider.issueKey({
        bookingId: booking.id,
        roomId: room.id,
        validFrom: booking.checkIn,
        validTo: booking.checkOut,
      });
      db.digitalKeys.push(key);
      db.logAudit(staff.email, 'DIGITAL_KEY_ISSUED', `${booking.reference}:${room.roomNumber}`);
      return { body: { booking, digitalKey: key }, status: 200 as const };
    }

    if (action === 'check_in') {
      booking.status = 'checked_in';
      if (booking.roomId) {
        const room = db.rooms.find((r) => r.id === booking.roomId);
        if (room) room.status = 'occupied';
      }
      db.logAudit(staff.email, 'STAFF_CHECKIN', booking.reference);
      return { body: { booking }, status: 200 as const };
    }

    if (action === 'check_out') {
      const wasActiveOrConfirmed =
        booking.status === 'confirmed' ||
        booking.status === 'pre_checked_in' ||
        booking.status === 'checked_in';

      booking.status = 'checked_out';
      if (booking.roomId) {
        const room = db.rooms.find((r) => r.id === booking.roomId);
        if (room) room.status = 'available';
      }
      db.digitalKeys.forEach((k) => {
        if (k.bookingId === booking.id && !k.revokedAt) {
          k.revokedAt = new Date().toISOString();
          db.logAudit(staff.email, 'DIGITAL_KEY_REVOKED', k.id);
        }
      });

      let emailSent = false;
      if (
        wasActiveOrConfirmed &&
        !booking.appreciationEmailSentAt &&
        VALID_EMAIL_RE.test((booking.guestEmail || '').trim())
      ) {
        const rt = db.roomTypes.find((t) => t.id === booking.roomTypeId);
        const roomTypeName = rt?.name || 'Suite';
        const roomLabel = booking.roomNumber
          ? `${roomTypeName} (Room ${booking.roomNumber})`
          : roomTypeName;

        await emailProvider.send(
          buildCheckoutAppreciationEmail({
            to: booking.guestEmail.trim().toLowerCase(),
            guestName: booking.guestName || 'Valued Guest',
            reference: booking.reference,
            roomLabel,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            bookAgainUrl,
          })
        );
        booking.appreciationEmailSentAt = new Date().toISOString();
        emailSent = true;
        db.logAudit(staff.email, 'CHECKOUT_APPRECIATION_EMAIL_SENT', booking.reference);
      }

      db.logAudit(staff.email, 'STAFF_CHECKOUT', booking.reference);
      return { body: { booking, emailSent }, status: 200 as const };
    }

    return { error: 'Unsupported action', status: 400 as const };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.body, { status: result.status });
}
