/**
 * Date, Timezone (Africa/Lagos WAT), Auto-Checkout & Overlap Utilities
 * for Paramount Place Hotel & Suites
 */

import type { Reservation } from '@/store/types';

export const HOTEL_TIMEZONE = 'Africa/Lagos'; // WAT = UTC+01:00 (no DST)
export const HOTEL_UTC_OFFSET = '+01:00';
export const DEFAULT_CHECKOUT_TIME = '12:00'; // 12:00 PM noon

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a Date into YYYY-MM-DD in the hotel's local timezone (Africa/Lagos, WAT).
 */
export function getHotelDateString(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: HOTEL_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to local clock if Intl timeZone is unavailable
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD date string safely at 12:00:00Z (noon UTC)
 * so adding/subtracting days NEVER suffers +/-1 day timezone setbacks.
 */
function parseYmdAtNoonUtc(dateStr: string): Date | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim().slice(0, 10);
  if (YMD_RE.test(trimmed)) {
    const d = new Date(`${trimmed}T12:00:00Z`);
    return isNaN(d.getTime()) ? null : d;
  }
  const fallback = new Date(dateStr);
  return isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Adds (or subtracts) calendar days to a YYYY-MM-DD date string with zero timezone drift.
 */
export function addDays(dateString: string, days: number): string {
  const d = parseYmdAtNoonUtc(dateString);
  if (!d) return dateString;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Returns YYYY-MM-DD strictly 1 calendar day after the given date string.
 */
export function getNextDayDateString(dateStr: string): string {
  if (!dateStr) return '';
  return addDays(dateStr, 1);
}

/**
 * Calculates number of nights between checkIn and checkOut dates.
 * Enforces minimum 1 night.
 */
export function calculateNights(checkIn: string, checkOut: string): number {
  const start = parseYmdAtNoonUtc(checkIn);
  const end = parseYmdAtNoonUtc(checkOut);
  if (!start || !end) return 1;

  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 1;
}

/**
 * Validates that checkout is strictly after checkin.
 */
export function isValidDateRange(checkIn: string, checkOut: string): boolean {
  const start = parseYmdAtNoonUtc(checkIn);
  const end = parseYmdAtNoonUtc(checkOut);
  if (!start || !end) return false;
  return end.getTime() > start.getTime();
}

/**
 * Formats a check-in / check-out range into a readable luxury string.
 * Example: "Jan 1, 2027 – Jan 3, 2027 (2 nights)"
 */
export function formatDateRange(checkIn: string, checkOut: string): string {
  if (!checkIn || !checkOut) return '—';
  try {
    const start = parseYmdAtNoonUtc(checkIn);
    const end = parseYmdAtNoonUtc(checkOut);
    if (!start || !end) return `${checkIn} – ${checkOut}`;

    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const nights = calculateNights(checkIn, checkOut);

    return `${fmt.format(start)} – ${fmt.format(end)} (${nights} night${nights > 1 ? 's' : ''})`;
  } catch {
    return `${checkIn} – ${checkOut}`;
  }
}

/**
 * Checks whether a specific room is available for the given date window.
 * Prevents overlapping bookings against existing non-cancelled and non-checked-out reservations.
 * Standard interval overlap: checkIn < res.checkOutDate && checkOut > res.checkInDate
 */
export function isRoomAvailable(
  roomId: string,
  checkIn: string,
  checkOut: string,
  reservations: Reservation[]
): boolean {
  if (!roomId || !checkIn || !checkOut || !isValidDateRange(checkIn, checkOut)) {
    return false;
  }

  const activeReservations = reservations.filter(
    (res) =>
      res.roomId === roomId &&
      res.status !== 'cancelled' &&
      res.status !== 'checked_out'
  );

  for (const res of activeReservations) {
    if (checkIn < res.checkOutDate && checkOut > res.checkInDate) {
      return false;
    }
  }

  return true;
}

/**
 * Returns formatted YYYY-MM-DD for today in hotel local timezone (Africa/Lagos WAT).
 */
export function getTodayDateString(): string {
  return getHotelDateString(new Date());
}

/**
 * Returns formatted YYYY-MM-DD for tomorrow in hotel local timezone (Africa/Lagos WAT).
 */
export function getTomorrowDateString(): string {
  return getNextDayDateString(getTodayDateString());
}

/**
 * Normalizes a 24h checkout time string (e.g. "12:00", "14:30") with safe fallback to "12:00".
 */
export function normalizeCheckoutTime(timeStr?: string | null): string {
  if (!timeStr) return DEFAULT_CHECKOUT_TIME;
  const m = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return DEFAULT_CHECKOUT_TIME;
  const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Formats "12:00" -> "12:00 PM", "14:30" -> "2:30 PM".
 */
export function formatCheckoutTime12h(timeStr?: string | null): string {
  const norm = normalizeCheckoutTime(timeStr);
  const [hhStr, mmStr] = norm.split(':');
  const hh = parseInt(hhStr, 10);
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mmStr} ${suffix}`;
}

/**
 * Returns the exact epoch ms when automatic checkout triggers for a given
 * checkOutDate (YYYY-MM-DD) and checkOutTime (HH:mm, default 12:00 PM WAT).
 */
export function getCheckoutDeadlineMs(
  checkOutDate: string,
  checkOutTime: string = DEFAULT_CHECKOUT_TIME
): number {
  const trimmed = String(checkOutDate || '').trim().slice(0, 10);
  if (!YMD_RE.test(trimmed)) return Number.POSITIVE_INFINITY;
  const normTime = normalizeCheckoutTime(checkOutTime);
  const ts = new Date(`${trimmed}T${normTime}:00${HOTEL_UTC_OFFSET}`).getTime();
  return Number.isFinite(ts) ? ts : Number.POSITIVE_INFINITY;
}

/**
 * Returns true if an active stay has passed its automatic checkout deadline
 * (default 12:00 PM WAT on expectedCheckOutDate).
 *
 * Safety guard: if a stay was checked in AFTER its recorded checkout deadline
 * (e.g. a legacy same-day date setback), do not immediately auto-checkout the guest
 * who just arrived — instead allow staff to edit/extend or check out manually.
 */
export function isStayDueForAutoCheckout(
  stay: {
    status?: string;
    expectedCheckOutDate?: string;
    expectedCheckOutTime?: string;
    checkInTime?: string;
  },
  nowMs: number = Date.now()
): boolean {
  if (stay.status && stay.status !== 'active') return false;
  if (!stay.expectedCheckOutDate) return false;

  const deadlineMs = getCheckoutDeadlineMs(
    stay.expectedCheckOutDate,
    stay.expectedCheckOutTime || DEFAULT_CHECKOUT_TIME
  );
  if (!Number.isFinite(deadlineMs)) return false;

  if (stay.checkInTime) {
    const checkInMs = new Date(stay.checkInTime).getTime();
    if (Number.isFinite(checkInMs) && checkInMs >= deadlineMs) {
      return false;
    }
  }

  return nowMs >= deadlineMs;
}
