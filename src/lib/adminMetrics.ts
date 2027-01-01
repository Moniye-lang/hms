/**
 * Single Source of Truth for Admin Room Availability & Reservation Metrics
 * Shared by /admin (Overview) and /admin/reservations so numbers NEVER diverge.
 */

import type { Reservation, Room, Stay } from '@/store/types';
import { getHotelDateString, getTodayDateString } from '@/lib/dateUtils';

export const ADMIN_ESCALATION_MS = 24 * 60 * 60 * 1000;

export interface HotelRevenueMetrics {
  totalCollected: number;
  totalBooked: number;
  todayCollected: number;
  todayBooked: number;
  todayBookingsCount: number;
  monthCollected: number;
  outstandingBalance: number;
}

/**
 * Single Source of Truth for Room Revenue shared by /admin Overview and /room-staff Reception KPIs.
 * Counts confirmed, checked-in, and completed stays (never includes ghost floor-toggled rooms with no booking).
 */
export function computeHotelRevenueMetrics(
  reservations: Reservation[],
  targetDate: string = getTodayDateString()
): HotelRevenueMetrics {
  const currentMonth = targetDate.slice(0, 7); // YYYY-MM
  let totalCollected = 0;
  let totalBooked = 0;
  let todayCollected = 0;
  let todayBooked = 0;
  let todayBookingsCount = 0;
  let monthCollected = 0;
  let outstandingBalance = 0;

  for (const r of reservations) {
    if (r.status === 'cancelled' || r.status === 'pending') continue;
    const total = Math.max(0, Number(r.totalAmount) || 0);
    const paid = Math.max(0, Number(r.depositPaid) || 0);
    const effectivePaid = r.paymentStatus === 'paid' && paid === 0 ? total : paid;

    totalBooked += total;
    totalCollected += effectivePaid;

    if (r.status === 'confirmed' || r.status === 'checked_in') {
      outstandingBalance += Math.max(0, total - effectivePaid);
    }

    const bookingHotelDay = r.createdAt
      ? getHotelDateString(new Date(r.createdAt))
      : r.checkInDate;
    if (bookingHotelDay === targetDate || r.checkInDate === targetDate) {
      todayCollected += effectivePaid;
      todayBooked += total;
      todayBookingsCount += 1;
    }
    if (
      (bookingHotelDay && bookingHotelDay.startsWith(currentMonth)) ||
      (r.checkInDate && r.checkInDate.startsWith(currentMonth))
    ) {
      monthCollected += effectivePaid;
    }
  }

  return {
    totalCollected,
    totalBooked,
    todayCollected,
    todayBooked,
    todayBookingsCount,
    monthCollected,
    outstandingBalance,
  };
}

export function isPendingEscalated(createdAt?: string, nowMs: number = Date.now()): boolean {
  if (!createdAt) return false;
  const ts = new Date(createdAt).getTime();
  return Number.isFinite(ts) && nowMs - ts >= ADMIN_ESCALATION_MS;
}

export interface AdminMetricsResult {
  today: string;
  totalRooms: number;
  availableRooms: number;
  occupiedRooms: number;
  occupiedWithCheckInRooms: Room[];
  manualOccupiedRooms: Room[];
  reservedRooms: number;
  outOfServiceRooms: number;
  normalizedReservations: Reservation[];
  scopedReservations: Reservation[];
  counts: {
    all: number;
    active: number;
    confirmed: number;
    checkedIn: number;
    checkedOut: number;
    cancelled: number;
    escalated: number;
  };
}

/**
 * Reconciles rooms, reservations, and active stays into one exact set of counts
 * so Available + Occupied + Reserved + Out of Service === totalRooms (17)
 * and Overview matches /admin/reservations down to the last room.
 */
export function computeAdminMetrics(
  rooms: Room[],
  reservations: Reservation[],
  activeStays: Stay[],
  options?: { includePast?: boolean; today?: string; nowMs?: number }
): AdminMetricsResult {
  const today = options?.today || getTodayDateString();
  const includePast = Boolean(options?.includePast);
  const nowMs = options?.nowMs ?? Date.now();

  // 1. Identify reservations backed by an active in-house stay
  const activeStayList = activeStays.filter((st) => st.status === 'active');
  const activeStayResIds = new Set(
    activeStayList.filter((st) => st.reservationId).map((st) => st.reservationId)
  );

  // 2. Normalize reservation statuses (active stay guarantees checked_in unless already closed)
  const normalizedReservations: Reservation[] = reservations.map((r) => {
    if (
      activeStayResIds.has(r.id) &&
      r.status !== 'checked_in' &&
      r.status !== 'checked_out' &&
      r.status !== 'cancelled'
    ) {
      return { ...r, status: 'checked_in' as const };
    }
    return r;
  });

  // 3. Scope visible reservations (same exact filter across Overview & /admin/reservations)
  //    - Pending < 24h stays with Room Staff only
  //    - Past check-outs hidden by default, EXCEPT actively checked-in guests always stay visible
  const scopedReservations = normalizedReservations
    .filter((r) => {
      if (r.status === 'pending' && !isPendingEscalated(r.createdAt, nowMs)) {
        return false;
      }
      if (!includePast && r.status !== 'checked_in' && r.checkOutDate && r.checkOutDate < today) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });

  // 4. Identify which rooms physically hold an active checked-in stay/reservation
  const checkedInRoomIds = new Set<string>();
  const checkedInRoomNums = new Set<string>();
  for (const st of activeStayList) {
    if (st.roomId) checkedInRoomIds.add(st.roomId);
    if (st.roomNumber) checkedInRoomNums.add(st.roomNumber.toLowerCase());
  }
  for (const r of normalizedReservations) {
    if (r.status === 'checked_in') {
      if (r.roomId) checkedInRoomIds.add(r.roomId);
      if (r.roomNumber) checkedInRoomNums.add(r.roomNumber.toLowerCase());
    }
  }

  // Also detect rooms holding an active confirmed reservation (starts today or earlier and not yet checked out)
  const confirmedActiveRoomIds = new Set<string>();
  const confirmedActiveRoomNums = new Set<string>();
  for (const r of normalizedReservations) {
    if (r.status === 'confirmed' && (!r.checkOutDate || r.checkOutDate >= today)) {
      if (r.roomId) confirmedActiveRoomIds.add(r.roomId);
      if (r.roomNumber) confirmedActiveRoomNums.add(r.roomNumber.toLowerCase());
    }
  }

  // 5. Partition every single room into strictly disjoint buckets that sum to rooms.length
  const occupiedWithCheckInRooms: Room[] = [];
  const manualOccupiedRooms: Room[] = [];
  let availableRooms = 0;
  let reservedRooms = 0;
  let outOfServiceRooms = 0;

  for (const room of rooms) {
    const numKey = room.roomNumber.toLowerCase();
    const hasCheckIn = checkedInRoomIds.has(room.id) || checkedInRoomNums.has(numKey);
    const hasConfirmed =
      confirmedActiveRoomIds.has(room.id) || confirmedActiveRoomNums.has(numKey);

    if (room.occupancyStatus === 'OUT_OF_SERVICE') {
      outOfServiceRooms += 1;
    } else if (hasCheckIn) {
      occupiedWithCheckInRooms.push(room);
    } else if (room.occupancyStatus === 'OCCUPIED') {
      manualOccupiedRooms.push(room);
    } else if (room.occupancyStatus === 'RESERVED' || hasConfirmed) {
      reservedRooms += 1;
    } else {
      availableRooms += 1;
    }
  }

  const occupiedRooms = occupiedWithCheckInRooms.length + manualOccupiedRooms.length;

  const confirmed = scopedReservations.filter((r) => r.status === 'confirmed').length;
  const checkedIn = scopedReservations.filter((r) => r.status === 'checked_in').length;
  const checkedOut = scopedReservations.filter((r) => r.status === 'checked_out').length;
  const cancelled = scopedReservations.filter((r) => r.status === 'cancelled').length;
  const escalated = scopedReservations.filter((r) => r.status === 'pending').length;

  return {
    today,
    totalRooms: rooms.length,
    availableRooms,
    occupiedRooms,
    occupiedWithCheckInRooms,
    manualOccupiedRooms,
    reservedRooms,
    outOfServiceRooms,
    normalizedReservations,
    scopedReservations,
    counts: {
      all: scopedReservations.length,
      active: checkedIn + confirmed + escalated,
      confirmed,
      checkedIn,
      checkedOut,
      cancelled,
      escalated,
    },
  };
}
