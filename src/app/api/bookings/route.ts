import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { db, calculateAvailabilityForType } from '@/server/db';
import { generateManageToken, hashToken } from '@/server/auth';
import { paymentStub } from '@/server/paymentStub';
import { checkRateLimit } from '@/server/rateLimit';
import { sendStaffPushNotification } from '@/server/webPush';

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`booking:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many booking attempts. Please wait.' }, { status: 429 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const {
    roomTypeId,
    roomNumber,
    checkIn,
    checkOut,
    guestsCount,
    guestName,
    guestEmail,
    guestPhone,
    specialRequests,
  } = body || {};
  if (
    !roomTypeId ||
    !checkIn ||
    !checkOut ||
    checkOut <= checkIn ||
    !guestsCount ||
    Number(guestsCount) < 1 ||
    Number(guestsCount) > 4 ||
    !guestName?.trim() ||
    !guestEmail?.includes('@') ||
    !guestPhone?.trim()
  ) {
    return NextResponse.json({ error: 'Missing or invalid booking fields' }, { status: 400 });
  }

  const result = await db.withBookingLock(async () => {
    const roomType = db.roomTypes.find((rt) => rt.id === roomTypeId);
    if (!roomType) {
      return { error: 'Invalid room type', status: 400 as const };
    }
    if (Number(guestsCount) > roomType.capacity) {
      return {
        error: `${roomType.name} accommodates up to ${roomType.capacity} guests.`,
        status: 400 as const,
      };
    }

    const calc = calculateAvailabilityForType({ roomTypeId, checkIn, checkOut });
    if (!calc || calc.availableCount < 1) {
      return { error: 'No rooms available for the selected dates and room type', status: 409 as const };
    }

    // Match the guest's chosen room (if provided) and verify it is currently available
    let assignedRoom = null;
    if (typeof roomNumber === 'string' && roomNumber.trim()) {
      assignedRoom =
        db.rooms.find(
          (r) =>
            r.roomNumber.toLowerCase() === roomNumber.trim().toLowerCase() ||
            r.id.toLowerCase() === roomNumber.trim().toLowerCase()
        ) || null;
      if (assignedRoom && assignedRoom.status !== 'available') {
        return {
          error: `Room ${assignedRoom.roomNumber} is currently ${assignedRoom.status}. Please select another room.`,
          status: 409 as const,
        };
      }
    }

    const reference = `HX-${Math.floor(10000 + Math.random() * 90000)}`;
    const rawManageToken = generateManageToken();
    const manageTokenHash = hashToken(rawManageToken);

    const payment = await paymentStub.authorize(calc.totalPrice, 'NGN', reference);
    if (!payment.success) {
      return { error: 'Payment authorization failed', status: 402 as const };
    }

    if (assignedRoom) {
      assignedRoom.status = 'reserved';
    }

    const booking = {
      id: `bkg-${crypto.randomBytes(6).toString('hex')}`,
      reference,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim().toLowerCase(),
      guestPhone: guestPhone.trim(),
      specialRequests: specialRequests?.trim() || undefined,
      roomTypeId,
      roomId: assignedRoom ? assignedRoom.id : null,
      roomNumber: assignedRoom
        ? assignedRoom.roomNumber
        : typeof roomNumber === 'string' && roomNumber.trim()
        ? roomNumber.trim()
        : undefined,
      checkIn,
      checkOut,
      guestsCount: Number(guestsCount),
      totalPrice: calc.totalPrice,
      status: 'pending' as const,
      manageTokenHash,
      manageToken: rawManageToken,
      createdAt: new Date().toISOString(),
    };

    db.bookings.push(booking);
    db.logAudit('guest', 'BOOKING_SUBMITTED_PENDING_PAYMENT', booking.reference);

    const { manageTokenHash: _hidden, manageToken: _hiddenRaw, ...safeBooking } = booking;
    return { booking: safeBooking, manageToken: rawManageToken, paymentRef: payment.providerRef, status: 201 as const };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  // Fire background Web Push notification to all subscribed staff phones/laptops
  // (works even when /room-staff is closed or user is on another app!)
  const b = result.booking;
  const rt = db.roomTypes.find((t) => t.id === b.roomTypeId);
  const roomText = b.roomNumber ? `Room ${b.roomNumber} (${rt?.name || 'Suite'})` : rt?.name || 'Suite';
  const amountText = `₦${Number(b.totalPrice || 0).toLocaleString('en-NG')}`;

  void sendStaffPushNotification({
    title: `🔔 New Room Reservation — ${b.reference}`,
    body: `${b.guestName} transferred ${amountText} for ${roomText}. Tap to verify & accept.`,
    url: '/room-staff',
    tag: `booking-${b.reference}`,
  });

  // Schedule a 1-minute follow-up push reminder if still unattended (skipped in Vitest)
  if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
    setTimeout(() => {
      void (async () => {
        await db.ensureLoaded(true);
        const stillPending = db.bookings.find(
          (item) => item.id === b.id && item.status === 'pending'
        );
        if (stillPending) {
          await sendStaffPushNotification({
            title: `⏰ Reminder: Unattended Reservation — ${b.reference}`,
            body: `${b.guestName} (${roomText} · ${amountText}) is still waiting for staff verification.`,
            url: '/room-staff',
            tag: `booking-reminder-${b.reference}`,
          });
        }
      })();
    }, 60_000);
  }

  return NextResponse.json(
    {
      booking: result.booking,
      manageToken: result.manageToken,
      manageUrl: `/manage?token=${result.manageToken}`,
      paymentRef: result.paymentRef,
    },
    { status: 201 }
  );
}
