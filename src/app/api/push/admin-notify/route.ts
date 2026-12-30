import { NextResponse } from 'next/server';
import { requirePortalSession } from '@/server/portalGuard';
import { sendStaffPushNotification } from '@/server/webPush';

interface AdminNotifyBody {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  department?: string;
  priority?: 'normal' | 'attention' | 'urgent';
  reportedBy?: string;
}

export async function POST(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'room_staff', 'stock_staff']);
  if (!guard.ok) return guard.response;

  let body: AdminNotifyBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const cleanTitle = (body.title || '').trim();
  const cleanBody = (body.body || '').trim();
  if (!cleanTitle && !cleanBody) {
    return NextResponse.json({ error: 'Notification title or body is required' }, { status: 400 });
  }

  const priorityPrefix =
    body.priority === 'urgent'
      ? 'URGENT Staff Report'
      : body.priority === 'attention'
      ? 'Attention Needed'
      : 'New Staff Report';

  const deptLabel =
    body.department === 'room_management'
      ? 'Room Staff'
      : body.department === 'stock_inventory'
      ? 'Stock Staff'
      : 'Staff';

  const senderName = (body.reportedBy || guard.actor.displayName || deptLabel).trim();

  const pushResult = await sendStaffPushNotification({
    title: `${priorityPrefix} — ${cleanTitle || deptLabel}`,
    body: cleanBody
      ? `${senderName} (${deptLabel}): ${cleanBody.slice(0, 140)}`
      : `${senderName} submitted a report for Admin review.`,
    url: body.url && body.url.startsWith('/admin') ? body.url : '/admin/reports',
    tag: body.tag || `admin-report-${Date.now()}`,
    targetPortal: 'admin',
  });

  return NextResponse.json({ ok: true, ...pushResult });
}
