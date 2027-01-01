/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 06: Checkout Settlement, Code Expiration & Room Turnaround
 * Features: F14 (Check-out Workflow) <-> F26 (Folio Close) & F09 (Code Expiration) & F11 (Room Turnaround)
 * Path: tests/e2e/tier3/t3_06_checkout_folio_close.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { GuestFolio, Stay, Room } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findStay,
  findFolio,
  findReservation,
  createTestReservation,
  checkInTestGuest,
  placeRestaurantOrder,
} from '../helpers/testHarness';
import { assertFolioSettled, assertFolioBalanceInvariant, assertPaymentRecorded } from '../helpers/ledgerAsserts';
import { assertCodeLifecycle, assertValidAccessCodeFormat } from '../helpers/accessCodeAsserts';
import {
  addDays,
  calculateNights,
  getCheckoutDeadlineMs,
  getNextDayDateString,
  isStayDueForAutoCheckout,
} from '@/lib/dateUtils';
import { computeAdminMetrics } from '@/lib/adminMetrics';

describe('Tier 3: T3-06 Checkout Settlement + Code Expiration + Room Turnaround', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-06-1: Front desk checkout settles outstanding folio balance with receipt and closes folio', () => {
    const store = getStore();
    const room = findRoom('204')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({
      roomId: room.id,
      roomNumber: room.roomNumber,
      checkInDate: '2026-12-05',
      checkOutDate: '2026-12-07', // 2 nights
      totalAmount: 640,
      depositPaid: 200,
      paymentStatus: 'partially_paid',
    });
    const { stay } = store.checkInGuest(res.id, room.id);

    // Add dining charge to stay folio
    placeRestaurantOrder(
      stay,
      [{ menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64 }],
      'charged_to_room'
    );

    // Check outstanding balance prior to checkout
    const summaryBeforeCheckout = assertFolioBalanceInvariant(stay.id);
    expect(summaryBeforeCheckout.outstandingBalance).toBeGreaterThan(0);

    // Front Desk Check-out via credit card
    const { folio: closedFolio, receiptId } = store.checkOutGuest(stay.id, 'credit_card');

    // Invariants:
    // 1. Receipt generated with RCP- prefix
    expect(receiptId).toMatch(/^RCP-\d{6}$/);

    // 2. Folio status is closed with closedAt timestamp
    expect(closedFolio.status).toBe('closed');
    expect(closedFolio.closedAt).toBeDefined();

    // 3. Final payment recorded in folio matching the exact balance prior to checkout
    const finalPayment = closedFolio.transactions.find(
      (tx) => tx.transactionType === 'payment' && tx.referenceId === receiptId
    );
    expect(finalPayment).toBeDefined();
    expect(finalPayment?.amount).toBe(summaryBeforeCheckout.outstandingBalance);
    expect(finalPayment?.paymentMethod).toBe('credit_card');

    // 4. Folio is fully settled with exactly $0 outstanding balance
    assertFolioSettled(stay.id);
  });

  it('T3-06-2: Checkout instantly expires guest access code and terminates active stay status', () => {
    const store = getStore();
    const room = findRoom('204')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay, accessCode } = store.checkInGuest(res.id, room.id);

    // Invariant prior to checkout: Stay is active, code is ACTIVE
    assertValidAccessCodeFormat(accessCode);
    assertCodeLifecycle(stay.id, 'ACTIVE');
    expect(findStay(stay.id)?.status).toBe('active');

    // Execute checkout
    store.checkOutGuest(stay.id, 'credit_card');

    // Invariants post-checkout:
    // 1. Stay status is completed
    const completedStay = findStay(stay.id);
    expect(completedStay?.status).toBe('completed');
    expect(completedStay?.checkOutTime).toBeDefined();

    // 2. Access code is EXPIRED
    assertCodeLifecycle(stay.id, 'EXPIRED');

    // 3. Reservation status is checked_out
    const updatedRes = findReservation(res.id);
    expect(updatedRes?.status).toBe('checked_out');

    // 4. Audit trail captures checkout and code expiration
    const audit = getStore().auditLogs.find(
      (log) => log.action === 'CHECKOUT_COMPLETED' && log.targetId === stay.id
    );
    expect(audit).toBeDefined();
    expect(audit?.details).toContain('Code expired');
  });

  it('T3-06-3: Checkout turns room occupancy to AVAILABLE and housekeeping status to DIRTY', () => {
    const store = getStore();
    const room = findRoom('204')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    // Verify room is OCCUPIED prior to checkout
    const occupiedRoom = findRoom(room.id);
    expect(occupiedRoom?.occupancyStatus).toBe('OCCUPIED');

    // Execute checkout
    store.checkOutGuest(stay.id, 'cash');

    // Invariants post-checkout:
    // 1. Room occupancy is AVAILABLE
    const roomAfterCheckout = findRoom(room.id);
    expect(roomAfterCheckout?.occupancyStatus).toBe('AVAILABLE');

    // 2. Room housekeeping is DIRTY
    expect(roomAfterCheckout?.housekeepingStatus).toBe('DIRTY');

    // 3. Room is NOT yet marked clean/inspected
    expect(roomAfterCheckout?.housekeepingStatus).not.toBe('CLEAN');
    expect(roomAfterCheckout?.housekeepingStatus).not.toBe('INSPECTED');
  });

  it('T3-06-4: Housekeeping turnaround workflow restores DIRTY room back to CLEAN and INSPECTED', () => {
    const store = getStore();
    const room = findRoom('204')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);
    store.checkOutGuest(stay.id, 'credit_card');

    // Step 0: Room is AVAILABLE / DIRTY post-checkout
    expect(findRoom(room.id)?.occupancyStatus).toBe('AVAILABLE');
    expect(findRoom(room.id)?.housekeepingStatus).toBe('DIRTY');

    // Step 1: Housekeeping attendant begins cleaning -> CLEANING
    store.updateHousekeepingStatus(room.id, 'CLEANING');
    expect(findRoom(room.id)?.housekeepingStatus).toBe('CLEANING');

    // Step 2: Attendant completes cleaning -> CLEAN
    store.updateHousekeepingStatus(room.id, 'CLEAN');
    expect(findRoom(room.id)?.housekeepingStatus).toBe('CLEAN');

    // Step 3: Floor supervisor inspects and certifies -> INSPECTED
    store.updateHousekeepingStatus(room.id, 'INSPECTED');
    const inspectedRoom = findRoom(room.id);
    expect(inspectedRoom?.occupancyStatus).toBe('AVAILABLE');
    expect(inspectedRoom?.housekeepingStatus).toBe('INSPECTED');

    // Step 4: Room is now fully available for next guest booking
    const availableRooms = getStore().rooms.filter(
      (r) => r.occupancyStatus === 'AVAILABLE' && (r.housekeepingStatus === 'CLEAN' || r.housekeepingStatus === 'INSPECTED')
    );
    expect(availableRooms.some((r) => r.id === room.id)).toBe(true);
  });

  it('T3-06-5: Date utilities avoid +/-1 day setbacks across month/year boundaries', () => {
    expect(getNextDayDateString('2026-12-31')).toBe('2027-01-01');
    expect(getNextDayDateString('2027-01-01')).toBe('2027-01-02');
    expect(addDays('2027-01-01', 3)).toBe('2027-01-04');
    expect(calculateNights('2027-01-01', '2027-01-04')).toBe(3);
  });

  it('T3-06-6: Active checked-in stays can be extended, moved to another room, edited, and reverted', () => {
    const store = getStore();
    const roomA = findRoom('102')!; // Classic 40,500
    const roomB = findRoom('208')!; // Deluxe 49,500
    store.updateRoomStatus(roomA.id, 'AVAILABLE', 'CLEAN');
    store.updateRoomStatus(roomB.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({
      roomId: roomA.id,
      roomNumber: roomA.roomNumber,
      roomCategory: roomA.category,
      checkInDate: '2027-01-01',
      checkOutDate: '2027-01-02', // 1 night = 40,500
      totalAmount: 40500,
      depositPaid: 40500,
      paymentStatus: 'paid',
    });
    const { stay } = store.checkInGuest(res.id, roomA.id);

    // Extend stay by +2 nights, set late checkout 15:00, move to Deluxe Room 208, add extra charge
    store.updateActiveStay(stay.id, {
      guestName: 'Chidi Updated',
      checkInDate: '2027-01-01',
      checkOutDate: '2027-01-04', // 3 nights
      expectedCheckOutTime: '15:00',
      roomId: roomB.id,
      depositPaid: 100000,
      paymentTag: 'Extended 2 nights',
      extraCharge: { description: 'Extra Bed', amount: 10000, department: 'front_desk' },
    });

    const updatedStay = findStay(stay.id)!;
    const updatedRes = findReservation(res.id)!;
    expect(updatedStay.guestName).toBe('Chidi Updated');
    expect(updatedStay.roomNumber).toBe('208');
    expect(updatedStay.expectedCheckOutDate).toBe('2027-01-04');
    expect(updatedStay.expectedCheckOutTime).toBe('15:00');
    expect(updatedRes.totalAmount).toBe(49500 * 3);
    expect(updatedRes.depositPaid).toBe(100000);
    expect(updatedRes.paymentStatus).toBe('partially_paid');
    expect(updatedRes.paymentTag).toBe('Extended 2 nights');
    expect(findRoom(roomA.id)?.occupancyStatus).toBe('AVAILABLE');
    expect(findRoom(roomA.id)?.housekeepingStatus).toBe('DIRTY');
    expect(findRoom(roomB.id)?.occupancyStatus).toBe('OCCUPIED');

    // Undo check-in reverts back to confirmed & RESERVED
    store.undoCheckIn(stay.id, 'revert_confirmed');
    expect(findStay(stay.id)?.status).toBe('cancelled');
    expect(findStay(stay.id)?.accessCodeStatus).toBe('EXPIRED');
    expect(findReservation(res.id)?.status).toBe('confirmed');
    expect(findRoom(roomB.id)?.occupancyStatus).toBe('RESERVED');
  });

  it('T3-06-7: Automatic 12:00 PM checkout checks out overdue stays while respecting late checkout & safety guard', () => {
    const store = getStore();
    const roomDue = findRoom('103')!;
    const roomLate = findRoom('104')!;
    store.updateRoomStatus(roomDue.id, 'AVAILABLE', 'CLEAN');
    store.updateRoomStatus(roomLate.id, 'AVAILABLE', 'CLEAN');

    const resDue = createTestReservation({
      roomId: roomDue.id,
      roomNumber: roomDue.roomNumber,
      checkInDate: '2026-12-31',
      checkOutDate: '2027-01-01',
      totalAmount: 40500,
      depositPaid: 40500,
      paymentStatus: 'paid',
    });
    const { stay: stayDue } = store.checkInGuest(resDue.id, roomDue.id);

    const resLate = createTestReservation({
      roomId: roomLate.id,
      roomNumber: roomLate.roomNumber,
      checkInDate: '2026-12-31',
      checkOutDate: '2027-01-01',
      expectedCheckOutTime: '16:00',
      totalAmount: 40500,
      depositPaid: 40500,
      paymentStatus: 'paid',
    });
    const { stay: stayLate } = store.checkInGuest(resLate.id, roomLate.id);

    // Force realistic check-in timestamps on Dec 31, 2026 at 14:00 WAT
    const dec31CheckInIso = '2026-12-31T13:00:00.000Z';
    getStore().activeStays.forEach((s) => {
      if (s.id === stayDue.id || s.id === stayLate.id) {
        s.checkInTime = dec31CheckInIso;
      }
    });

    // At 12:30 PM WAT on Jan 1, 2027: stayDue (12:00 PM) must auto-checkout, stayLate (4:00 PM) stays active
    const jan1Noon30Ms = new Date('2027-01-01T12:30:00+01:00').getTime();
    const autoList = store.runAutoCheckoutOverdueStays(jan1Noon30Ms);
    expect(autoList.map((x) => x.stayId)).toEqual([stayDue.id]);
    expect(findStay(stayDue.id)?.status).toBe('completed');
    expect(findStay(stayDue.id)?.accessCodeStatus).toBe('EXPIRED');
    expect(findReservation(resDue.id)?.status).toBe('checked_out');
    expect(findRoom(roomDue.id)?.occupancyStatus).toBe('AVAILABLE');
    expect(findRoom(roomDue.id)?.housekeepingStatus).toBe('DIRTY');

    expect(findStay(stayLate.id)?.status).toBe('active');
    expect(findRoom(roomLate.id)?.occupancyStatus).toBe('OCCUPIED');

    // Safety guard: guest checked in at 4:48 PM on Jan 1 with a legacy 2027-01-01 checkout date is NOT auto-checked out immediately
    expect(
      isStayDueForAutoCheckout(
        {
          status: 'active',
          expectedCheckOutDate: '2027-01-01',
          expectedCheckOutTime: '12:00',
          checkInTime: '2027-01-01T16:48:00+01:00',
        },
        new Date('2027-01-01T22:00:00+01:00').getTime()
      )
    ).toBe(false);
    expect(getCheckoutDeadlineMs('2027-01-01', '12:00')).toBe(
      new Date('2027-01-01T12:00:00+01:00').getTime()
    );
  });

  it('T3-06-8: Admin metrics reconcile room availability & check-ins consistently and checkInGuest closes superseded same-room stays', () => {
    const store = getStore();
    const room105 = findRoom('105')!;
    const room206 = findRoom('206')!;
    store.updateRoomStatus(room105.id, 'AVAILABLE', 'CLEAN');
    store.updateRoomStatus(room206.id, 'OCCUPIED', 'CLEAN'); // Manual floor-occupied without reservation

    // First stay on Room 105
    const r1 = createTestReservation({
      roomId: room105.id,
      roomNumber: room105.roomNumber,
      checkInDate: '2026-12-30',
      checkOutDate: '2026-12-31',
      totalAmount: 40500,
      depositPaid: 40500,
      paymentStatus: 'paid',
    });
    const { stay: s1 } = store.checkInGuest(r1.id, room105.id);

    // Second check-in on same Room 105 must close superseded s1 so only 1 active stay occupies Room 105
    const r2 = createTestReservation({
      roomId: room105.id,
      roomNumber: room105.roomNumber,
      checkInDate: '2027-01-01',
      checkOutDate: '2027-01-02',
      totalAmount: 40500,
      depositPaid: 40500,
      paymentStatus: 'paid',
    });
    const { stay: s2 } = store.checkInGuest(r2.id, room105.id);

    expect(findStay(s1.id)?.status).toBe('completed');
    expect(findReservation(r1.id)?.status).toBe('checked_out');
    expect(findStay(s2.id)?.status).toBe('active');
    expect(findReservation(r2.id)?.status).toBe('checked_in');

    // Compute unified Admin metrics shared by /admin and /admin/reservations
    const state = getStore();
    const m = computeAdminMetrics(state.rooms, state.reservations, state.activeStays, {
      today: '2027-01-01',
      includePast: false,
    });

    expect(m.totalRooms).toBe(17);
    expect(m.occupiedWithCheckInRooms.map((r) => r.roomNumber)).toEqual(['105']);
    expect(m.manualOccupiedRooms.map((r) => r.roomNumber)).toEqual(['206']);
    expect(m.occupiedRooms).toBe(2);
    expect(m.availableRooms).toBe(15);
    expect(
      m.availableRooms + m.occupiedRooms + m.reservedRooms + m.outOfServiceRooms
    ).toBe(m.totalRooms);
    expect(m.counts.checkedIn).toBe(1);
  });
});
