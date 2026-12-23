import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { db, calculateAvailabilityForType } from '@/server/db';
import { generateManageToken, hashToken } from '@/server/auth';
import { paymentStub } from '@/server/paymentStub';
import { emailProvider, buildBookingConfirmationEmail } from '@/server/email';
import { checkRateLimit } from '@/server/rateLimit';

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

  const { roomTypeId, checkIn, checkOut, guestsCount, guestName, guestEmail, guestPhone, specialRequests } = body || {};
  if (
    !roomTypeId ||
    !checkIn ||
    !checkOut ||
    checkOut <= checkIn ||
    !guestsCount ||
    guestsCount < 1 ||
    !guestName?.trim() ||
    !guestEmail?.includes('@') ||
    !guestPhone?.trim()
  ) {
    return NextResponse.json({ error: 'Missing or invalid booking fields' }, { status: 400 });
  }

  const result = await db.withBookingLock(async () => {
    const calc = calculateAvailabilityForType({ roomTypeId, checkIn, checkOut });
    if (!calc || calc.availableCount < 1) {
      return { error: 'No rooms available for the selected dates and room type', status: 409 as const };
    }

    const reference = `HX-${Math.floor(10000 + Math.random() * 90000)}`;
    const rawManageToken = generateManageToken();
    const manageTokenHash = hashToken(rawManageToken);

    const payment = await paymentStub.authorize(calc.totalPrice, 'NGN', reference);
    if (!payment.success) {
      return { error: 'Payment authorization failed', status: 402 as const };
    }

    const booking = {
      id: `bkg-${crypto.randomBytes(6).toString('hex')}`,
      reference,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim().toLowerCase(),
      guestPhone: guestPhone.trim(),
      specialRequests: specialRequests?.trim() || undefined,
      roomTypeId,
      roomId: null,
      checkIn,
      checkOut,
      guestsCount: Number(guestsCount),
      totalPrice: calc.totalPrice,
      status: 'confirmed' as const,
      manageTokenHash,
      createdAt: new Date().toISOString(),
    };

    db.bookings.push(booking);
    db.logAudit('guest', 'BOOKING_CREATED', booking.reference);

    const rt = db.roomTypes.find((t) => t.id === roomTypeId)!;
    const baseUrl = process.env.ALLOWED_ORIGIN || 'http://localhost:3000';
    await emailProvider.send(
      buildBookingConfirmationEmail({
        to: booking.guestEmail,
        guestName: booking.guestName,
        reference: booking.reference,
        roomTypeName: rt.name,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        totalPrice: booking.totalPrice,
        manageUrl: `${baseUrl}/manage?token=${rawManageToken}`,
      })
    );

    const { manageTokenHash: _hidden, ...safeBooking } = booking;
    return { booking: safeBooking, manageToken: rawManageToken, paymentRef: payment.providerRef, status: 201 as const };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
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
