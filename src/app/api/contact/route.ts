import { NextResponse } from 'next/server';
import { emailProvider, buildContactInquiryEmail } from '@/server/email';
import { checkRateLimit } from '@/server/rateLimit';

function resolveHotelInbox(): string {
  const configured = process.env.CONTACT_TO_EMAIL?.trim();
  if (configured && configured.includes('@')) return configured;

  // Extract email address from EMAIL_FROM (e.g., "Paramount Place <booking@paramountplaceng.com>")
  const fromRaw = process.env.EMAIL_FROM?.trim() || '';
  const match = fromRaw.match(/<([^>]+@[^>]+)>/);
  if (match && match[1]) return match[1].trim();
  if (fromRaw.includes('@')) return fromRaw;

  return 'booking@paramountplaceng.com';
}

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`contact:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many messages sent. Please wait a moment and try again.' },
      { status: 429 }
    );
  }

  let body: {
    name?: string;
    email?: string;
    phone?: string;
    department?: string;
    message?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const name = (body.name?.trim() || '').slice(0, 120);
  const email = (body.email?.trim() || '').slice(0, 180);
  const phone = (body.phone?.trim() || 'Not provided').slice(0, 40);
  const department = (body.department?.trim() || 'General Inquiry').slice(0, 80);
  const message = (body.message?.trim() || '').slice(0, 4000);

  if (!name || !email.includes('@') || !message) {
    return NextResponse.json(
      { error: 'Name, valid email, and message are required.' },
      { status: 400 }
    );
  }

  // Always deliver strictly to the hotel's configured inbox (never relay to arbitrary visitor email)
  const hotelInbox = resolveHotelInbox();

  const result = await emailProvider.send(
    buildContactInquiryEmail({
      to: hotelInbox,
      name,
      email,
      phone,
      department,
      message,
    })
  );

  return NextResponse.json({ ok: true, messageId: result.messageId });
}
