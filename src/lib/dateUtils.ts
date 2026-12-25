/**
 * Date and Reservation Overlap Utilities for The Grand Paramount Hotel
 */

import type { Reservation } from '@/store/types';

/**
 * Returns YYYY-MM-DD strictly 24 hours (1 calendar day) after the given date string.
 */
export function getNextDayDateString(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Calculates number of nights between checkIn and checkOut dates.
 * Enforces minimum 1 night.
 */
export function calculateNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 1;
  
  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 1;
}

/**
 * Validates that checkout is strictly after checkin.
 */
export function isValidDateRange(checkIn: string, checkOut: string): boolean {
  if (!checkIn || !checkOut) return false;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
  return end.getTime() > start.getTime();
}

/**
 * Formats a check-in / check-out range into a readable luxury string.
 * Example: "Nov 15, 2026 – Nov 18, 2026 (3 nights)"
 */
export function formatDateRange(checkIn: string, checkOut: string): string {
  if (!checkIn || !checkOut) return '—';
  try {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return `${checkIn} – ${checkOut}`;

    const startFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(start);
    const endFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(end);
    const nights = calculateNights(checkIn, checkOut);

    return `${startFmt} – ${endFmt} (${nights} night${nights > 1 ? 's' : ''})`;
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

  // Active reservations that occupy the room
  const activeReservations = reservations.filter(
    (res) =>
      res.roomId === roomId &&
      res.status !== 'cancelled' &&
      res.status !== 'checked_out'
  );

  for (const res of activeReservations) {
    // Interval overlap condition:
    // Requested [checkIn, checkOut) intersects [res.checkInDate, res.checkOutDate)
    if (checkIn < res.checkOutDate && checkOut > res.checkInDate) {
      return false; // Collision detected
    }
  }

  return true;
}

function formatLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns formatted YYYY-MM-DD for today in the user's local timezone.
 */
export function getTodayDateString(): string {
  return formatLocalDateString(new Date());
}

/**
 * Returns formatted YYYY-MM-DD for tomorrow in the user's local timezone.
 */
export function getTomorrowDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatLocalDateString(d);
}

/**
 * Adds days to a YYYY-MM-DD date string.
 */
export function addDays(dateString: string, days: number): string {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return dateString;
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}
