import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { hashToken } from '@/server/auth';

const ALLOWED_WINDOW_HOURS = 72;

function isWithinCheckinWindow(checkInDateStr: string): boolean {
  const checkInMs = new Date(checkInDateStr).getTime();
  const hoursUntil = (checkInMs - Date.now()) / (1000 * 60 * 60);
  return hoursUntil <= ALLOWED_WINDOW_HOURS && hoursUntil >= -24;
}

export async function GET(req: Request) {
  await db.ensureLoaded(true);
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');
  if (!token) {
    return NextResponse.json({ error: 'Token is required' }, { status: 400 });
  }

  const booking = db.bookings.find((b) => b.manageTokenHash === hashToken(token));
  if (!booking) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 404 });
  }

  const withinWindow = isWithinCheckinWindow(booking.checkIn);
  const existingCheckin = db.checkinDetails.find((c) => c.bookingId === booking.id) || null;
  const { manageTokenHash: _hidden, ...safeBooking } = booking;

  return NextResponse.json({
    booking: safeBooking,
    withinWindow,
    checkinDetail: existingCheckin,
  });
}

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');
  if (!token) {
    return NextResponse.json({ error: 'Token is required' }, { status: 400 });
  }

  const booking = db.bookings.find((b) => b.manageTokenHash === hashToken(token));
  if (!booking) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 404 });
  }
  if (booking.status === 'cancelled' || booking.status === 'checked_out') {
    return NextResponse.json({ error: 'Booking is not eligible for check-in' }, { status: 400 });
  }
  if (!isWithinCheckinWindow(booking.checkIn)) {
    return NextResponse.json(
      { error: `Digital check-in is only available within ${ALLOWED_WINDOW_HOURS} hours before arrival` },
      { status: 400 }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { arrivalTime, vehiclePlate, idFileName, idFileMime, idFileSizeBytes, termsAccepted } = body || {};
  if (!arrivalTime || !termsAccepted) {
    return NextResponse.json({ error: 'Arrival time and terms acceptance are required' }, { status: 400 });
  }

  const allowedMimes = ['image/jpeg', 'image/png', 'application/pdf'];
  if (idFileMime && !allowedMimes.includes(idFileMime)) {
    return NextResponse.json({ error: 'Invalid ID document type (JPEG, PNG, PDF only)' }, { status: 400 });
  }
  if (idFileSizeBytes && idFileSizeBytes > 5 * 1024 * 1024) {
    return NextResponse.json({ error: 'ID document exceeds 5MB limit' }, { status: 400 });
  }

  // Store ID metadata/placeholder outside public web root
  const uploadDir = path.resolve(process.cwd(), process.env.SECURE_UPLOAD_DIR || '.secure_uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const safeName = `${booking.reference}-${crypto.randomBytes(6).toString('hex')}-${path.basename(idFileName || 'id.png')}`;
  const storedPath = path.join(uploadDir, safeName);
  fs.writeFileSync(storedPath, `SECURE_ID_REF:${booking.id}:${new Date().toISOString()}`);

  const detail = {
    id: `chk-${crypto.randomBytes(6).toString('hex')}`,
    bookingId: booking.id,
    arrivalTime,
    vehiclePlate: vehiclePlate?.trim() || undefined,
    idDocumentPath: storedPath,
    termsAcceptedAt: new Date().toISOString(),
  };

  db.checkinDetails = db.checkinDetails.filter((c) => c.bookingId !== booking.id);
  db.checkinDetails.push(detail);
  booking.status = 'pre_checked_in';
  db.logAudit('guest', 'DIGITAL_CHECKIN_COMPLETED', booking.reference);

  return NextResponse.json({ status: booking.status, checkinDetailId: detail.id });
}
