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
});
