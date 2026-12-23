export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  template: 'confirmation' | 'cancellation' | 'modification' | 'checkin_link';
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<{ messageId: string }>;
}

// Dev outbox for inspection/testing without logging PII to stdout
export const devEmailOutbox: EmailMessage[] = [];

export const emailProvider: EmailProvider = {
  async send(message: EmailMessage) {
    devEmailOutbox.push(message);

    const apiKey = process.env.RESEND_API_KEY?.trim();
    const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

    if (!apiKey || isTest) {
      return { messageId: `dev-msg-${Date.now()}` };
    }

    const from =
      process.env.EMAIL_FROM?.trim() || 'Paramount Place <onboarding@resend.dev>';

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!res.ok) {
        console.error('[Resend] Failed to send email:', res.status, data.message || data);
        return { messageId: `resend-err-${Date.now()}` };
      }

      return { messageId: data.id || `resend-msg-${Date.now()}` };
    } catch (err) {
      console.error('[Resend] Network error sending email:', err);
      return { messageId: `resend-err-${Date.now()}` };
    }
  },
};

export function getPublicBaseUrl(req?: Request): string {
  const configured = process.env.ALLOWED_ORIGIN?.trim().replace(/\/+$/, '');
  if (configured && !configured.includes('localhost') && !configured.includes('127.0.0.1')) {
    return configured;
  }

  if (req) {
    const origin = req.headers.get('origin')?.trim().replace(/\/+$/, '');
    if (origin && !origin.includes('localhost') && !origin.includes('127.0.0.1')) {
      return origin;
    }

    const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const host = forwardedHost || req.headers.get('host')?.trim();
    const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
    if (host && !host.includes('localhost') && !host.includes('127.0.0.1')) {
      return `${proto}://${host}`;
    }

    try {
      const urlOrigin = new URL(req.url).origin;
      if (urlOrigin && urlOrigin !== 'null') {
        return urlOrigin;
      }
    } catch {
      // ignore invalid URL
    }
  }

  if (process.env.VERCEL_URL?.trim()) {
    return `https://${process.env.VERCEL_URL.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  return configured || 'http://localhost:3000';
}

export function buildBookingConfirmationEmail(params: {
  to: string;
  guestName: string;
  reference: string;
  roomTypeName: string;
  checkIn: string;
  checkOut: string;
  totalPrice: number;
  manageUrl: string;
}): EmailMessage {
  return {
    to: params.to,
    template: 'confirmation',
    subject: `Booking Confirmed — ${params.reference} | Paramount Place`,
    html: `<p>Dear ${params.guestName},</p>
<p>Your reservation <strong>${params.reference}</strong> for <strong>${params.roomTypeName}</strong> (${params.checkIn} to ${params.checkOut}) is confirmed.</p>
<p>Total: ₦${params.totalPrice.toLocaleString('en-US')}</p>
<p><a href="${params.manageUrl}">Manage your booking</a></p>`,
  };
}

export function buildCheckinLinkEmail(params: {
  to: string;
  guestName: string;
  reference: string;
  checkinUrl: string;
}): EmailMessage {
  return {
    to: params.to,
    template: 'checkin_link',
    subject: `Digital Check-In Ready — ${params.reference} | Paramount Place`,
    html: `<p>Dear ${params.guestName},</p>
<p>Your digital check-in window is now open for reservation <strong>${params.reference}</strong>.</p>
<p><a href="${params.checkinUrl}">Complete Digital Check-In</a></p>`,
  };
}

export function buildCancellationEmail(params: {
  to: string;
  guestName: string;
  reference: string;
  refundAmount: number;
}): EmailMessage {
  return {
    to: params.to,
    template: 'cancellation',
    subject: `Reservation Cancelled — ${params.reference} | Paramount Place`,
    html: `<p>Dear ${params.guestName},</p>
<p>Your reservation <strong>${params.reference}</strong> has been cancelled. Applicable refund: ₦${params.refundAmount.toLocaleString('en-US')}.</p>`,
  };
}

export function buildModificationEmail(params: {
  to: string;
  guestName: string;
  reference: string;
  checkIn: string;
  checkOut: string;
  totalPrice: number;
}): EmailMessage {
  return {
    to: params.to,
    template: 'modification',
    subject: `Reservation Updated — ${params.reference} | Paramount Place`,
    html: `<p>Dear ${params.guestName},</p>
<p>Your reservation <strong>${params.reference}</strong> has been updated to ${params.checkIn} – ${params.checkOut}. New total: ₦${params.totalPrice.toLocaleString('en-US')}.</p>`,
  };
}
