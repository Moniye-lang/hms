import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { generateManageToken, hashToken } from '@/server/auth';
import { checkRateLimit } from '@/server/rateLimit';
import { emailProvider } from '@/server/email';

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`lookup:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many lookup requests. Please wait.' }, { status: 429 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { reference, email } = body || {};
  if (!reference?.trim() || !email?.includes('@')) {
    return NextResponse.json({ error: 'Reference and valid email are required' }, { status: 400 });
  }

  await db.ensureLoaded(true);
  const booking = db.bookings.find(
    (b) =>
      b.reference.toUpperCase() === reference.trim().toUpperCase() &&
      b.guestEmail.toLowerCase() === email.trim().toLowerCase()
  );

  if (booking) {
    const freshToken = generateManageToken();
    booking.manageTokenHash = hashToken(freshToken);
    await db.persistAsync();
    const baseUrl = process.env.ALLOWED_ORIGIN || 'http://localhost:3000';
    await emailProvider.send({
      to: booking.guestEmail,
      template: 'checkin_link',
      subject: `Manage Your Booking — ${booking.reference} | Paramount Place`,
      html: `<p>Dear ${booking.guestName},</p><p>Use this secure link to manage your booking: <a href="${baseUrl}/manage?token=${freshToken}">Manage Booking</a></p>`,
    });
  }

  // Always return generic success to avoid leaking whether a booking exists
  return NextResponse.json({
    message: 'If a matching reservation exists, a fresh manage link has been sent to your email.',
  });
}
