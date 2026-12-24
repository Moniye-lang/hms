import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { generateManageToken, hashToken } from '@/server/auth';
import { checkRateLimit } from '@/server/rateLimit';
import { emailProvider, buildManageLinkEmail, getPublicBaseUrl } from '@/server/email';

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
    const baseUrl = getPublicBaseUrl(req);
    await emailProvider.send(
      buildManageLinkEmail({
        to: booking.guestEmail,
        guestName: booking.guestName,
        reference: booking.reference,
        manageUrl: `${baseUrl}/manage?token=${freshToken}`,
      })
    );
  }

  // Always return generic success to avoid leaking whether a booking exists
  return NextResponse.json({
    message: 'If a matching reservation exists, a fresh manage link has been sent to your email.',
  });
}
