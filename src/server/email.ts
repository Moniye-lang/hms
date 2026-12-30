import fs from 'fs';
import path from 'path';

const LOGO_CID = 'paramount-logo';
let cachedLogoBase64: string | null | undefined;

function getLogoBase64(): string | null {
  if (cachedLogoBase64 !== undefined) return cachedLogoBase64;
  try {
    const candidates = [
      path.join(process.cwd(), 'public', 'logo.jpg'),
      path.join(process.cwd(), 'public', 'logo.png'),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        cachedLogoBase64 = fs.readFileSync(filePath).toString('base64');
        return cachedLogoBase64;
      }
    }
  } catch {
    // Fallback cleanly if filesystem read is unavailable
  }
  cachedLogoBase64 = null;
  return null;
}

export interface EmailMessage {
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  template:
    | 'confirmation'
    | 'cancellation'
    | 'modification'
    | 'checkin_link'
    | 'checkout_appreciation';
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
      const payload: Record<string, unknown> = {
        from,
        to: [message.to],
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        subject: message.subject,
        html: message.html,
      };

      if (message.html.includes(`cid:${LOGO_CID}`)) {
        const logoBase64 = getLogoBase64();
        if (logoBase64) {
          payload.attachments = [
            {
              filename: 'paramount-logo.jpg',
              content: logoBase64,
              content_id: LOGO_CID,
            },
          ];
        }
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function renderEmailLayout(options: {
  eyebrow: string;
  heading: string;
  introHtml: string;
  reference?: string;
  details?: Array<{ label: string; value: string; highlight?: boolean }>;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const detailsRows = (options.details || [])
    .map(
      (row) => `
      <tr>
        <td style="padding:11px 0;border-bottom:1px solid #E5D8B0;font-size:13px;color:#475569;font-weight:500;">
          ${escapeHtml(row.label)}
        </td>
        <td align="right" style="padding:11px 0;border-bottom:1px solid #E5D8B0;font-size:14px;color:${
          row.highlight ? '#8E7322' : '#1E293B'
        };font-weight:${row.highlight ? '700' : '600'};">
          ${escapeHtml(row.value)}
        </td>
      </tr>`
    )
    .join('');

  const referenceBlock = options.reference
    ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;background:#1E293B;border-radius:12px;border:1px solid #D4AF37;">
        <tr>
          <td align="center" style="padding:18px 20px;">
            <div style="font-size:10px;letter-spacing:2.4px;text-transform:uppercase;color:#E5C158;font-weight:700;margin-bottom:6px;">
              Booking Reference
            </div>
            <div style="font-family:'Courier New',Courier,monospace;font-size:26px;letter-spacing:4px;font-weight:700;color:#FFFFFF;">
              ${escapeHtml(options.reference)}
            </div>
          </td>
        </tr>
      </table>`
    : '';

  const ctaBlock =
    options.ctaLabel && options.ctaUrl
      ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 8px 0;">
        <tr>
          <td align="center">
            <a href="${escapeHtml(options.ctaUrl)}" target="_blank" style="display:inline-block;background:#1E293B;color:#E5C158;text-decoration:none;font-size:13px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;padding:15px 30px;border-radius:10px;border:1px solid #D4AF37;">
              ${escapeHtml(options.ctaLabel)} &rarr;
            </a>
          </td>
        </tr>
      </table>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(options.heading)} | Paramount Place</title>
</head>
<body style="margin:0;padding:0;background-color:#F5EDD1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5EDD1;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#FDF8E7;border-radius:16px;overflow:hidden;border:1px solid #E5D8B0;box-shadow:0 8px 30px rgba(30,41,59,0.08);">
          <!-- Luxury Navy Header -->
          <tr>
            <td align="center" style="background-color:#1E293B;padding:28px 24px 24px 24px;border-bottom:3px solid #D4AF37;">
              <div style="margin-bottom:14px;">
                <img src="cid:${LOGO_CID}" alt="Paramount Place" width="92" height="92" style="display:block;width:92px;height:92px;border-radius:14px;border:1.5px solid #D4AF37;background-color:#0B0D12;object-fit:contain;" />
              </div>
              <div style="color:#E5C158;font-size:13px;letter-spacing:4px;margin-bottom:6px;">&#9733; &#9733; &#9733; &#9733;</div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:23px;font-weight:700;letter-spacing:2.5px;color:#FFFFFF;text-transform:uppercase;">
                Paramount Place
              </div>
              <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#CBD5E1;margin-top:5px;">
                Hotel &amp; Suites &middot; Elewuro, Akobo, Ibadan
              </div>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:30px 28px 24px 28px;background-color:#FFFFFF;">
              <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#8E7322;margin-bottom:6px;">
                ${escapeHtml(options.eyebrow)}
              </div>
              <h1 style="margin:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#1E293B;">
                ${escapeHtml(options.heading)}
              </h1>
              <div style="font-size:14px;line-height:1.65;color:#334155;">
                ${options.introHtml}
              </div>

              ${referenceBlock}

              ${
                detailsRows
                  ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 8px 0;border-top:1px solid #E5D8B0;">
                      ${detailsRows}
                    </table>`
                  : ''
              }

              ${ctaBlock}

              ${
                options.footerNote
                  ? `<p style="margin:20px 0 0 0;font-size:12px;line-height:1.6;color:#64748B;text-align:center;">
                      ${escapeHtml(options.footerNote)}
                    </p>`
                  : ''
              }
            </td>
          </tr>

          <!-- Complimentary Perks Strip -->
          <tr>
            <td style="background-color:#FBF5DF;padding:16px 24px;border-top:1px solid #E5D8B0;text-align:center;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8E7322;margin-bottom:4px;">
                Included For All Lodgers
              </div>
              <div style="font-size:12px;color:#334155;line-height:1.6;">
                Complimentary Breakfast &middot; Free Swimming &middot; Free Gym &middot; Free Wi-Fi &amp; Streaming &middot; Free Laundry &middot; 24/7 Power
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background-color:#1E293B;padding:18px 24px;color:#94A3B8;font-size:11px;line-height:1.6;">
              <strong style="color:#FDF8E7;">Paramount Place Hotel &amp; Suites</strong><br/>
              Elewuro, Akobo, Ibadan, Oyo State, Nigeria<br/>
              Check-In &amp; Check-Out: 12:00 PM &ndash; 12:00 PM &middot; 24-Hour Front Desk
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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
    html: renderEmailLayout({
      eyebrow: 'Reservation Confirmed',
      heading: 'We Look Forward to Welcoming You',
      introHtml: `Dear <strong>${escapeHtml(params.guestName)}</strong>,<br/><br/>Thank you for choosing <strong>Paramount Place Hotel &amp; Suites</strong>. Your reservation has been confirmed — please keep your booking reference below for check-in or bank transfer narration.`,
      reference: params.reference,
      details: [
        { label: 'Suite Category', value: params.roomTypeName },
        { label: 'Check-In', value: `${params.checkIn} (12:00 PM)` },
        { label: 'Check-Out', value: `${params.checkOut} (12:00 PM)` },
        { label: 'Total Amount', value: formatNaira(params.totalPrice), highlight: true },
      ],
      ctaLabel: 'Manage Your Booking',
      ctaUrl: params.manageUrl,
      footerNote:
        'Need to change dates or cancel? Use the button above anytime. Free cancellation applies up to 48 hours before check-in.',
    }),
  };
}

export function buildManageLinkEmail(params: {
  to: string;
  guestName: string;
  reference: string;
  manageUrl: string;
}): EmailMessage {
  return {
    to: params.to,
    template: 'checkin_link',
    subject: `Manage Your Booking — ${params.reference} | Paramount Place`,
    html: renderEmailLayout({
      eyebrow: 'Reservation Access',
      heading: 'Your Secure Manage Booking Link',
      introHtml: `Dear <strong>${escapeHtml(params.guestName)}</strong>,<br/><br/>Here is your fresh link to view, modify, or cancel your reservation at <strong>Paramount Place Hotel &amp; Suites</strong>.`,
      reference: params.reference,
      ctaLabel: 'Open My Reservation',
      ctaUrl: params.manageUrl,
      footerNote: 'If you did not request this link, you can safely ignore this email.',
    }),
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
    html: renderEmailLayout({
      eyebrow: 'Pre-Arrival Check-In',
      heading: 'Your Digital Check-In Window Is Open',
      introHtml: `Dear <strong>${escapeHtml(params.guestName)}</strong>,<br/><br/>Complete your digital check-in ahead of arrival so your suite is ready the moment you step into our Ibadan reception.`,
      reference: params.reference,
      ctaLabel: 'Complete Digital Check-In',
      ctaUrl: params.checkinUrl,
      footerNote: 'Check-in starts at 12:00 PM. Our 24-hour front desk is always available to assist.',
    }),
  };
}

export function buildCancellationEmail(params: {
  to: string;
  guestName: string;
  reference: string;
  refundAmount: number;
}): EmailMessage {
  const refundPhone =
    process.env.NEXT_PUBLIC_REFUND_PHONE?.trim() || '07078819420';

  return {
    to: params.to,
    template: 'cancellation',
    subject: `Reservation Cancelled — ${params.reference} | Paramount Place`,
    html: renderEmailLayout({
      eyebrow: 'Cancellation Confirmation',
      heading: 'Your Reservation Has Been Cancelled',
      introHtml: `Dear <strong>${escapeHtml(params.guestName)}</strong>,<br/><br/>As requested, your reservation at <strong>Paramount Place Hotel &amp; Suites</strong> has been cancelled. Please reach out to <strong>${escapeHtml(refundPhone)}</strong> for your refund.`,
      reference: params.reference,
      details: [
        { label: 'Status', value: 'Cancelled' },
        { label: 'Refund Contact', value: refundPhone, highlight: true },
      ],
      footerNote: `Please reach out to ${refundPhone} with your booking reference (${params.reference}) to process your refund.`,
    }),
  };
}

export function buildRejectionEmail(params: {
  to: string;
  guestName: string;
  reference: string;
  roomTypeName: string;
  totalPrice: number;
  reason?: string;
}): EmailMessage {
  const escalationPhone =
    process.env.NEXT_PUBLIC_REFUND_PHONE?.trim() || '07078819420';
  const reasonText =
    params.reason?.trim() || 'Bank transfer could not be verified by front desk.';

  return {
    to: params.to,
    template: 'cancellation',
    subject: `Reservation Could Not Be Confirmed — ${params.reference} | Paramount Place`,
    html: renderEmailLayout({
      eyebrow: 'Reservation Update',
      heading: 'Reservation Could Not Be Confirmed',
      introHtml: `Dear <strong>${escapeHtml(params.guestName)}</strong>,<br/><br/>Unfortunately, your reservation <strong>${escapeHtml(params.reference)}</strong> at <strong>Paramount Place Hotel &amp; Suites</strong> could not be confirmed.<br/><br/><strong>Reason:</strong> ${escapeHtml(reasonText)}<br/><br/>If you have already been debited, need an alternative room, or want further assistance, please reach out immediately to <strong>${escapeHtml(escalationPhone)}</strong> with your booking reference.`,
      reference: params.reference,
      details: [
        { label: 'Suite Category', value: params.roomTypeName },
        { label: 'Booking Amount', value: formatNaira(params.totalPrice) },
        { label: 'Reason', value: reasonText },
        { label: 'Escalation Phone', value: escalationPhone, highlight: true },
      ],
      footerNote: `For immediate escalation or refund assistance, call or WhatsApp ${escalationPhone} with reference ${params.reference}.`,
    }),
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
    html: renderEmailLayout({
      eyebrow: 'Reservation Updated',
      heading: 'Your Stay Dates Have Been Updated',
      introHtml: `Dear <strong>${escapeHtml(params.guestName)}</strong>,<br/><br/>Your reservation at <strong>Paramount Place Hotel &amp; Suites</strong> has been updated with your new stay dates below.`,
      reference: params.reference,
      details: [
        { label: 'New Check-In', value: `${params.checkIn} (12:00 PM)` },
        { label: 'New Check-Out', value: `${params.checkOut} (12:00 PM)` },
        { label: 'Updated Total', value: formatNaira(params.totalPrice), highlight: true },
      ],
      footerNote: 'We look forward to hosting you at Elewuro, Akobo, Ibadan.',
    }),
  };
}

export function buildContactInquiryEmail(params: {
  to: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  message: string;
}): EmailMessage {
  return {
    to: params.to,
    replyTo: params.email,
    template: 'confirmation',
    subject: `New Inquiry (${params.department}) — ${params.name} | Paramount Place`,
    html: renderEmailLayout({
      eyebrow: 'Direct Website Inquiry',
      heading: `New Message from ${params.name}`,
      introHtml: escapeHtml(params.message).replace(/\n/g, '<br/>'),
      details: [
        { label: 'Sender Name', value: params.name },
        { label: 'Sender Email', value: params.email },
        { label: 'Phone Number', value: params.phone },
        { label: 'Department', value: params.department },
      ],
      footerNote: 'Submitted via the Paramount Place Ibadan contact form.',
    }),
  };
}

export function buildCheckoutAppreciationEmail(params: {
  to: string;
  guestName: string;
  reference?: string;
  roomLabel?: string;
  checkIn?: string;
  checkOut?: string;
  bookAgainUrl: string;
}): EmailMessage {
  const frontDeskPhone =
    process.env.NEXT_PUBLIC_REFUND_PHONE?.trim() || '07078819420';
  const replyToEmail =
    process.env.CONTACT_EMAIL?.trim() || 'Paramountplace664@gmail.com';

  const details: Array<{ label: string; value: string; highlight?: boolean }> = [];
  if (params.roomLabel) {
    details.push({ label: 'Suite Stayed In', value: params.roomLabel });
  }
  if (params.checkIn) {
    details.push({ label: 'Check-In Date', value: params.checkIn });
  }
  if (params.checkOut) {
    details.push({ label: 'Check-Out Date', value: params.checkOut });
  }
  details.push({ label: '24/7 Front Desk', value: frontDeskPhone, highlight: true });

  const subjectRef = params.reference ? ` — ${params.reference}` : '';

  return {
    to: params.to,
    replyTo: replyToEmail,
    template: 'checkout_appreciation',
    subject: `Thank You for Staying With Us${subjectRef} | Paramount Place`,
    html: renderEmailLayout({
      eyebrow: 'Thank You For Your Stay',
      heading: 'We Truly Appreciate You',
      introHtml: `Dear <strong>${escapeHtml(params.guestName)}</strong>,<br/><br/>Thank you for choosing <strong>Paramount Place Hotel &amp; Suites</strong> for your recent stay in Elewuro, Akobo, Ibadan. It was a genuine pleasure hosting you, and we hope your time with us was peaceful, comfortable, and memorable.<br/><br/>We wish you safe travels ahead and would love to welcome you back whenever you are in Ibadan. If there is any feedback you would like to share or anything we can prepare for your next visit, simply reply to this email or call our front desk at <strong>${escapeHtml(frontDeskPhone)}</strong>.`,
      reference: params.reference,
      details,
      ctaLabel: 'Book Your Next Stay',
      ctaUrl: params.bookAgainUrl,
      footerNote:
        'Thank you once again for staying at Paramount Place Hotel & Suites. We look forward to welcoming you home again soon.',
    }),
  };
}
