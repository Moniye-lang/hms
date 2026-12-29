export type ClientStaffLogCategory =
  | 'auth'
  | 'booking'
  | 'room'
  | 'stock'
  | 'report'
  | 'account'
  | 'maintenance';

export const STAFF_LOG_UPDATED_EVENT = 'paramount-staff-log-updated';

export function emitStaffLogUpdated(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(STAFF_LOG_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export function logStaffActivity(input: {
  category: ClientStaffLogCategory;
  action: string;
  details: string;
  targetRef?: string;
  portal?: 'admin' | 'room_staff' | 'stock_staff' | 'menu_admin';
}): void {
  if (typeof window === 'undefined') return;

  void fetch('/api/staff-logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify(input),
  })
    .then((res) => {
      if (res.ok) emitStaffLogUpdated();
    })
    .catch(() => {
      // Never block UI interactions if logging fails transiently
    });
}
