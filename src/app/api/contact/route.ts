import { NextResponse } from 'next/server';
import { emailProvider } from '@/server/email';
import { checkRateLimit } from '@/server/rateLimit';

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

  const name = body.name?.trim() || '';
  const email = body.email?.trim() || '';
  const phone = body.phone?.trim() || 'Not provided';
  const department = body.department?.trim() || 'General Inquiry';
  const message = body.message?.trim() || '';

  if (!name || !email.includes('@') || !message) {
    return NextResponse.json(
      { error: 'Name, valid email, and message are required.' },
      { status: 400 }
    );
  }

  const hotelInbox =
    process.env.CONTACT_TO_EMAIL?.trim() || email;

  const result = await emailProvider.send({
    to: hotelInbox,
    template: 'confirmation',
    subject: `New Inquiry (${department}) — ${name} | Paramount Place`,
    html: `<p><strong>New Contact Form Inquiry</strong></p>
<p><strong>Name:</strong> ${name}<br/>
<strong>Email:</strong> ${email}<br/>
<strong>Phone:</strong> ${phone}<br/>
<strong>Department:</strong> ${department}</p>
<p><strong>Message:</strong><br/>${message.replace(/\n/g, '<br/>')}</p>`,
  });

  return NextResponse.json({ ok: true, messageId: result.messageId });
}
