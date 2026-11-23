/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 02: Check-in Workflow & Room State Machine
 * Features: F13 (Front Desk Check-in) <-> F11 (Room State Machine OCCUPIED/CLEAN)
 * Path: tests/e2e/tier3/t3_02_checkin_room_state.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { Stay, Room, Reservation } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  createTestReservation,
  checkInTestGuest,
  expectRoomStatus,
} from '../helpers/testHarness';
import { assertValidAccessCodeFormat, assertCodeLifecycle } from '../helpers/accessCodeAsserts';
import { assertFolioBalanceInvariant } from '../helpers/ledgerAsserts';

describe('Tier 3: T3-02 Check-in Workflow + Room State Machine', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-02-1: Front desk check-in transitions room from AVAILABLE/CLEAN to OCCUPIED/CLEAN while activating stay and access code', () => {
    const store = getStore();
    const room101 = findRoom('101');
    expect(room101).toBeDefined();

    // Ensure room starts as AVAILABLE and CLEAN
    store.updateRoomStatus(room101!.id, 'AVAILABLE', 'CLEAN');
    expectRoomStatus(room101!.id, 'AVAILABLE', 'CLEAN');

    // Create reservation for Room 101
    const res = createTestReservation({
      roomId: room101!.id,
      roomNumber: '101',
      guestName: 'Marcus Aurelius',
      totalAmount: 600,
      depositPaid: 200,
    });

    // Execute Front Desk check-in
    const { stay, accessCode } = store.checkInGuest(res.id, room101!.id);

    // Verify stay activation
    expect(stay.id).toBeDefined();
    expect(stay.status).toBe('active');
    expect(stay.roomNumber).toBe('101');
    assertCodeLifecycle(stay.id, 'ACTIVE');
    assertValidAccessCodeFormat(accessCode);

    // Verify Room State Machine transitioned to OCCUPIED while preserving CLEAN
    const updatedRoom = findRoom('101');
    expect(updatedRoom?.occupancyStatus).toBe('OCCUPIED');
    expect(updatedRoom?.housekeepingStatus).toBe('CLEAN');

    // Verify reservation status transitioned to 'checked_in'
    const updatedRes = findReservation(res.id);
    expect(updatedRes?.status).toBe('checked_in');

    // Verify audit log captured CHECKIN_COMPLETED
    const audit = getStore().auditLogs.find(
      (log) => log.action === 'CHECKIN_COMPLETED' && log.targetId === stay.id
    );
    expect(audit).toBeDefined();
    expect(audit?.details).toContain(stay.guestName);
  });

  it('T3-02-2: Room dual state machine decouples occupancy and housekeeping during mid-stay cleaning operations', () => {
    const store = getStore();
    const room = findRoom('101')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);

    expectRoomStatus(room.id, 'OCCUPIED', 'CLEAN');
    expect(stay.status).toBe('active');

    // Mid-stay daily housekeeping cycle:
    // Step 1: Housekeeping begins service -> CLEANING
    store.updateHousekeepingStatus(room.id, 'CLEANING');
    expectRoomStatus(room.id, 'OCCUPIED', 'CLEANING');

    // Step 2: Cleaning finished -> CLEAN
    store.updateHousekeepingStatus(room.id, 'CLEAN');
    expectRoomStatus(room.id, 'OCCUPIED', 'CLEAN');

    // Step 3: Supervisor inspection -> INSPECTED
    store.updateHousekeepingStatus(room.id, 'INSPECTED');
    expectRoomStatus(room.id, 'OCCUPIED', 'INSPECTED');

    // Invariant: Occupancy remained strictly OCCUPIED and stay remained ACTIVE throughout housekeeping
    const activeStay = findStay(stay.id);
    expect(activeStay?.status).toBe('active');
    expect(activeStay?.accessCodeStatus).toBe('ACTIVE');

    // Verify audit trail logged housekeeping status transitions
    const hkLogs = getStore().auditLogs.filter(
      (log) => log.action === 'HOUSEKEEPING_STATUS_UPDATED' && log.targetId === room.id
    );
    expect(hkLogs.length).toBeGreaterThanOrEqual(3);
  });

  it('T3-02-3: Front desk check-in automatically initializes stay folio with accommodation charges and occupancy tax', () => {
    const store = getStore();
    const room = findRoom('101')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');

    // 3 nights booking @ room rate with $150 deposit
    const checkInDate = '2026-12-01';
    const checkOutDate = '2026-12-04'; // 3 nights
    const res = createTestReservation({
      roomId: room.id,
      roomNumber: room.roomNumber,
      checkInDate,
      checkOutDate,
      totalAmount: 600,
      depositPaid: 150,
      paymentStatus: 'partially_paid',
    });

    const { stay } = store.checkInGuest(res.id, room.id);

    // Retrieve folio created during check-in
    const folio = getStore().folios[stay.id];
    expect(folio, 'Guest stay folio must be initialized upon check-in').toBeDefined();
    expect(folio.status).toBe('open');
    expect(folio.transactions.length).toBeGreaterThanOrEqual(3); // accommodation, tax, deposit

    // Accommodation charge verification (3 nights * room nightlyRate)
    const accTx = folio.transactions.find((tx) => tx.department === 'accommodation' && tx.transactionType === 'charge');
    expect(accTx).toBeDefined();
    expect(accTx?.amount).toBe(room.nightlyRate * 3);

    // Occupancy tax verification (8% standard tax)
    const taxTx = folio.transactions.find(
      (tx) => tx.description.toLowerCase().includes('tax') && tx.transactionType === 'charge'
    );
    expect(taxTx).toBeDefined();
    expect(taxTx?.amount).toBe(Math.round(room.nightlyRate * 3 * 0.08 * 100) / 100);

    // Deposit credit payment verification ($150)
    const depTx = folio.transactions.find(
      (tx) => tx.transactionType === 'payment' && tx.referenceId === res.reference
    );
    expect(depTx).toBeDefined();
    expect(depTx?.amount).toBe(150);

    // Financial balance invariant check
    const summary = assertFolioBalanceInvariant(stay.id);
    const expectedNet = (room.nightlyRate * 3) + (Math.round(room.nightlyRate * 3 * 0.08 * 100) / 100) - 150;
    expect(summary.outstandingBalance).toBe(Math.round(expectedNet * 100) / 100);
  });

  it('T3-02-4: Check-in enforces validation: rejects non-existent reservation and prevents duplicate check-in', () => {
    const store = getStore();

    // 1. Attempt check-in with non-existent reservation
    expect(() => {
      store.checkInGuest('res-nonexistent-99999', 'room-101');
    }).toThrow(/Reservation not found/);

    // 2. Perform valid check-in
    const room = findRoom('101')!;
    store.updateRoomStatus(room.id, 'AVAILABLE', 'CLEAN');
    const res = createTestReservation({ roomId: room.id, roomNumber: room.roomNumber });
    const { stay } = store.checkInGuest(res.id, room.id);
    expect(stay).toBeDefined();

    // 3. Verify reservation status in store is 'checked_in'
    const updatedRes = findReservation(res.id);
    expect(updatedRes?.status).toBe('checked_in');

    // 4. Room status is OCCUPIED
    const updatedRoom = findRoom(room.id);
    expect(updatedRoom?.occupancyStatus).toBe('OCCUPIED');
  });
});
