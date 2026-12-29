/**
 * The Grand Paramount Hotel Management System
 * Front Desk Reception & Operations Utility Functions
 */

import type {
  Room,
  Reservation,
  Stay,
  HousekeepingStatus,
  RoomOccupancyStatus,
  GuestFolio,
} from '@/store/types';
import { roundToCents } from '@/lib/ledgerCalculations';
import { getTodayDateString } from '@/lib/dateUtils';

export const DEFAULT_OPERATIONAL_DATE = getTodayDateString();

/**
 * Checks whether two date ranges overlap.
 * Hotel standard: checkout date can match another booking's checkin date (same-day turnaround).
 * Invariant: startA < endB && endA > startB
 */
export function doDatesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  if (!startA || !endA || !startB || !endB) return false;
  return startA < endB && endA > startB;
}

/**
 * Strict collision prevention for room allocation.
 * Returns true if the room is available for the given dates, false if collision exists or room is out of service.
 */
export function isRoomAvailableForDates(
  roomId: string,
  checkInDate: string,
  checkOutDate: string,
  reservations: Reservation[],
  activeStays: Stay[],
  rooms: Room[],
  excludeReservationId?: string
): boolean {
  // Find room and verify not OUT_OF_SERVICE
  const room = rooms.find((r) => r.id === roomId || r.roomNumber === roomId);
  if (!room || room.occupancyStatus === 'OUT_OF_SERVICE') {
    return false;
  }

  // Check active stays collision
  for (const stay of activeStays) {
    if (stay.status === 'active' && (stay.roomId === room.id || stay.roomNumber === room.roomNumber)) {
      // Active stay overlaps if checkInDate < stay.expectedCheckOutDate
      if (checkInDate < stay.expectedCheckOutDate) {
        return false;
      }
    }
  }

  // Check confirmed or checked_in reservations collision
  for (const res of reservations) {
    if (excludeReservationId && res.id === excludeReservationId) {
      continue;
    }

    if (
      (res.status === 'confirmed' || res.status === 'checked_in') &&
      (res.roomId === room.id || res.roomNumber === room.roomNumber)
    ) {
      if (doDatesOverlap(checkInDate, checkOutDate, res.checkInDate, res.checkOutDate)) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Returns next state in housekeeping workflow:
 * DIRTY -> CLEANING -> CLEAN -> INSPECTED
 */
export function getNextHousekeepingStatus(current: HousekeepingStatus): HousekeepingStatus {
  switch (current) {
    case 'DIRTY':
      return 'CLEANING';
    case 'CLEANING':
      return 'CLEAN';
    case 'CLEAN':
      return 'INSPECTED';
    case 'INSPECTED':
      return 'DIRTY'; // Recycle if needed
    default:
      return 'CLEAN';
  }
}

export function getHousekeepingActionLabel(current: HousekeepingStatus): string {
  switch (current) {
    case 'DIRTY':
      return 'Start Cleaning';
    case 'CLEANING':
      return 'Mark as Clean';
    case 'CLEAN':
      return 'Inspect & Approve';
    case 'INSPECTED':
      return 'Mark as Dirty';
    default:
      return 'Advance State';
  }
}

export interface ReceptionKPIStats {
  totalRooms: number;
  availableRooms: number;
  occupiedRooms: number;
  reservedRooms: number;
  roomsNeedingCleaning: number;
  expectedArrivalsToday: number;
  expectedDeparturesToday: number;
  occupancyRate: number;
  todayAccommodationRevenue: number;
}

/**
 * Calculates the 8 live operational metrics for the Front Desk Reception.
 */
export function computeReceptionKPIs(
  rooms: Room[],
  reservations: Reservation[],
  activeStays: Stay[],
  folios: Record<string, GuestFolio>,
  operationalDate: string = getTodayDateString()
): ReceptionKPIStats {
  const totalRooms = rooms.length;
  const availableRooms = rooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
  const occupiedRooms = rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
  const reservedRooms = rooms.filter((r) => r.occupancyStatus === 'RESERVED').length;
  const roomsNeedingCleaning = rooms.filter(
    (r) => r.housekeepingStatus === 'DIRTY' || r.housekeepingStatus === 'CLEANING'
  ).length;

  // Expected Arrivals Today: confirmed reservations arriving on operationalDate whose check-out hasn't passed
  const expectedArrivalsToday = reservations.filter(
    (r) =>
      r.status === 'confirmed' &&
      r.checkInDate === operationalDate &&
      (!r.checkOutDate || r.checkOutDate >= operationalDate)
  ).length;

  // Expected Departures Today: active stays or checked-in reservations departing on operationalDate
  const expectedDeparturesToday = activeStays.filter(
    (s) => s.status === 'active' && s.expectedCheckOutDate === operationalDate
  ).length;

  // Occupancy Rate (%)
  const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

  // Today's Accommodation Revenue: run-rate of all currently occupied rooms
  // plus any accommodation charges logged in folios for today
  let todayAccommodationRevenue = 0;
  for (const r of rooms) {
    if (r.occupancyStatus === 'OCCUPIED') {
      todayAccommodationRevenue += r.nightlyRate;
    }
  }

  // Check if any additional accommodation charges were posted today
  for (const folio of Object.values(folios)) {
    if (folio && Array.isArray(folio.transactions)) {
      for (const tx of folio.transactions) {
        if (
          tx.department === 'accommodation' &&
          tx.transactionType === 'charge' &&
          tx.timestamp &&
          tx.timestamp.startsWith(operationalDate)
        ) {
          // Note: occupied run-rate already reflects daily stay rate, avoid duplicate adding
        }
      }
    }
  }

  todayAccommodationRevenue = roundToCents(todayAccommodationRevenue);

  return {
    totalRooms,
    availableRooms,
    occupiedRooms,
    reservedRooms,
    roomsNeedingCleaning,
    expectedArrivalsToday,
    expectedDeparturesToday,
    occupancyRate,
    todayAccommodationRevenue,
  };
}
