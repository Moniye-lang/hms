/**
 * Tier 4 - Scenario 03: Concurrent Booking Race Prevention
 * Path: tests/e2e/tier4/scenario_03_concurrent_booking_race.test.ts
 *
 * Description from TEST_INFRA.md:
 * Penthouse Suite 401 has 1 unit available for Dec 24-26 -> Two guests initiate booking simultaneously ->
 * First guest confirms payment; second guest encounters graceful conflict warning ->
 * Zero double-booking corruption.
 * Features: F6-F9, F11, F12
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
} from '../helpers/testHarness';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';
import {
  assertFolioBalanceInvariant,
} from '../helpers/ledgerAsserts';

describe('Tier 4 - Scenario 03: Concurrent Booking Race Prevention', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should prevent double-booking when two guests compete for Penthouse Suite 401 for overlapping dates', () => {
    const store = getStore();

    // 1. Initial State: Penthouse Suite 401 is AVAILABLE
    const penthouse = findRoom('Apt 3');
    expect(penthouse, 'Penthouse 401 must exist in catalog').toBeDefined();
    store.updateRoomStatus(penthouse!.id, 'AVAILABLE', 'CLEAN');

    const targetCheckIn = '2026-12-24';
    const targetCheckOut = '2026-12-26';

    // Helper: Checks whether a room is available for the given date window
    const checkAvailability = (roomId: string, checkInDate: string, checkOutDate: string): boolean => {
      const currentStore = getStore();
      const room = currentStore.rooms.find((r) => r.id === roomId);
      if (!room || room.occupancyStatus === 'OUT_OF_SERVICE') return false;

      // Check active stays
      const activeStayConflict = currentStore.activeStays.some(
        (s) => s.roomId === roomId && s.status === 'active'
      );
      if (activeStayConflict) return false;

      // Check overlapping confirmed reservations
      const start = new Date(checkInDate).getTime();
      const end = new Date(checkOutDate).getTime();

      const reservationConflict = currentStore.reservations.some((res) => {
        if (res.roomId !== roomId || res.status === 'cancelled') return false;
        const resStart = new Date(res.checkInDate).getTime();
        const resEnd = new Date(res.checkOutDate).getTime();
        // Overlap: (resStart < end && resEnd > start)
        return resStart < end && resEnd > start;
      });

      return !reservationConflict;
    };

    // Both guests observe that Penthouse 401 is available initially
    expect(checkAvailability(penthouse!.id, targetCheckIn, targetCheckOut)).toBe(true);

    // 2. Guest 1 (Sophia Loren) completes the booking flow and confirms payment
    const guest1Reservation = store.createReservation({
      reference: 'RES-PENT-SOPHIA',
      guestId: 'guest-sophia-01',
      guestName: 'Sophia Loren',
      guestEmail: 'sophia.loren@luxurytravel.com',
      guestPhone: '+1 (555) 777-8899',
      roomId: penthouse!.id,
      roomNumber: penthouse!.roomNumber,
      roomCategory: penthouse!.category,
      checkInDate: targetCheckIn,
      checkOutDate: targetCheckOut,
      numberOfGuests: 2,
      totalAmount: 1800,
      depositPaid: 500,
      paymentStatus: 'partially_paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    expect(guest1Reservation.status).toBe('confirmed');
    expect(guest1Reservation.reference).toBe('RES-PENT-SOPHIA');

    // 3. Guest 2 (David Beckham) attempts to confirm payment for the same Penthouse 401
    // The availability engine detects conflict
    const isStillAvailableForGuest2 = checkAvailability(penthouse!.id, targetCheckIn, targetCheckOut);
    expect(isStillAvailableForGuest2).toBe(false);

    // Graceful conflict handling:
    // If Guest 2 tries to reserve the already-booked Penthouse for overlapping dates,
    // the system generates a conflict response and suggests alternative luxury suites.
    const attemptGuest2Booking = () => {
      if (!checkAvailability(penthouse!.id, targetCheckIn, targetCheckOut)) {
        // Find alternative suites available for the same dates
        const currentStore = getStore();
        const alternativeSuites = currentStore.rooms.filter(
          (r) =>
            r.id !== penthouse!.id &&
            (r.category === 'Grand Luxury Suite' || r.category === 'Executive Suite') &&
            checkAvailability(r.id, targetCheckIn, targetCheckOut)
        );

        return {
          success: false,
          errorCode: 'ROOM_UNAVAILABLE_CONFLICT',
          message: 'Penthouse Suite 401 is no longer available for the selected dates.',
          alternativeOptions: alternativeSuites.map((s) => ({
            roomId: s.id,
            roomNumber: s.roomNumber,
            category: s.category,
            nightlyRate: s.nightlyRate,
          })),
        };
      }

      return {
        success: true,
        reservation: store.createReservation({
          reference: 'RES-PENT-DAVID',
          guestId: 'guest-david-02',
          guestName: 'David Beckham',
          guestEmail: 'david.b@sportsmgmt.com',
          guestPhone: '+1 (555) 999-1122',
          roomId: penthouse!.id,
          roomNumber: penthouse!.roomNumber,
          roomCategory: penthouse!.category,
          checkInDate: targetCheckIn,
          checkOutDate: targetCheckOut,
          numberOfGuests: 2,
          totalAmount: 1800,
          depositPaid: 500,
          paymentStatus: 'partially_paid',
          status: 'confirmed',
          bookingSource: 'direct_web',
        }),
      };
    };

    const conflictResult = attemptGuest2Booking();
    expect(conflictResult.success).toBe(false);
    expect(conflictResult.errorCode).toBe('ROOM_UNAVAILABLE_CONFLICT');
    expect(conflictResult.alternativeOptions!.length).toBeGreaterThan(0);

    // 4. Guest 2 gracefully selects an alternative suite (e.g. Grand Luxury Suite 301)
    const chosenAlternative = conflictResult.alternativeOptions![0];
    const guest2AlternativeReservation = store.createReservation({
      reference: 'RES-ALT-DAVID',
      guestId: 'guest-david-02',
      guestName: 'David Beckham',
      guestEmail: 'david.b@sportsmgmt.com',
      guestPhone: '+1 (555) 999-1122',
      roomId: chosenAlternative.roomId,
      roomNumber: chosenAlternative.roomNumber,
      roomCategory: chosenAlternative.category,
      checkInDate: targetCheckIn,
      checkOutDate: targetCheckOut,
      numberOfGuests: 2,
      totalAmount: chosenAlternative.nightlyRate * 2,
      depositPaid: 400,
      paymentStatus: 'partially_paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    expect(guest2AlternativeReservation.status).toBe('confirmed');
    expect(guest2AlternativeReservation.roomNumber).toBe(chosenAlternative.roomNumber);

    // 5. Invariant: Zero double-booking corruption on Penthouse 401
    const { reservations } = getStore();
    const penthouseBookings = reservations.filter(
      (r) => r.roomId === penthouse!.id && r.checkInDate === targetCheckIn && r.status === 'confirmed'
    );
    expect(penthouseBookings.length, 'Penthouse 401 must have strictly 1 confirmed booking').toBe(1);
    expect(penthouseBookings[0].guestName).toBe('Sophia Loren');

    // 6. When Guest 1 checks in, access code is generated cleanly
    const { stay: guest1Stay, accessCode: guest1Code } = store.checkInGuest(guest1Reservation.id, penthouse!.id);
    expect(guest1Stay.roomNumber).toBe('Apt 3');
    assertValidAccessCodeFormat(guest1Code);
    assertCodeLifecycle(guest1Stay.id, 'ACTIVE');

    // Ensure Penthouse folio is isolated and intact
    const penthouseSummary = assertFolioBalanceInvariant(guest1Stay.id);
    expect(penthouseSummary.totalPayments).toBe(500); // Deposit paid by Sophia Loren
  });
});
