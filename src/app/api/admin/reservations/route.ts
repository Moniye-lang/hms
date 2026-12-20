import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { verifyJwt } from '@/server/auth';
import { mockQrKeyProvider } from '@/server/keyProvider';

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

  await db.ensureLoaded(true);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { bookingId, action, roomId } = body || {};
  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  if (action === 'assign_room' && roomId) {
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 });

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
    return NextResponse.json({ booking, digitalKey: key });
  }

  if (action === 'check_in') {
    booking.status = 'checked_in';
    if (booking.roomId) {
      const room = db.rooms.find((r) => r.id === booking.roomId);
      if (room) room.status = 'occupied';
    }
    db.logAudit(staff.email, 'STAFF_CHECKIN', booking.reference);
    return NextResponse.json({ booking });
  }

  if (action === 'check_out') {
    booking.status = 'checked_out';
    if (booking.roomId) {
      const room = db.rooms.find((r) => r.id === booking.roomId);
      if (room) room.status = 'cleaning';
    }
    db.digitalKeys.forEach((k) => {
      if (k.bookingId === booking.id && !k.revokedAt) {
        k.revokedAt = new Date().toISOString();
        db.logAudit(staff.email, 'DIGITAL_KEY_REVOKED', k.id);
      }
    });
    db.logAudit(staff.email, 'STAFF_CHECKOUT', booking.reference);
    return NextResponse.json({ booking });
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
