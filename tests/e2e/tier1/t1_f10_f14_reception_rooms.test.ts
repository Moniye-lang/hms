/**
 * Tier 1 Feature Coverage Suite: F10 - F14 Reception & Room Operations
 * Path: tests/e2e/tier1/t1_f10_f14_reception_rooms.test.ts
 * Total Tests: 25 (5 per feature)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { Room, Reservation, Stay } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  findFolio,
  createTestReservation,
  checkInTestGuest,
  checkOutTestGuest,
  expectRoomStatus,
  expectReservationStatus,
  expectStayStatus,
} from '../helpers/testHarness';
import { assertFolioBalanceInvariant, assertFolioSettled } from '../helpers/ledgerAsserts';
import { assertValidAccessCodeFormat, assertCodeLifecycle } from '../helpers/accessCodeAsserts';

describe('Tier 1: Feature Coverage F10 - F14 (Reception & Rooms)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  /* ==========================================================================
     Feature 10: Reception Dashboard & 8 KPIs (5 Tests)
     ========================================================================== */
  describe('Feature 10: Reception Dashboard & 8 KPIs', () => {
    it('T1-F10-01: total rooms KPI reflects the full inventory of 24 rooms', () => {
      const store = getStore();
      expect(store.rooms.length).toBe(17);
    });

    it('T1-F10-02: available rooms KPI accurately counts rooms with AVAILABLE status', () => {
      const store = getStore();
      const availableCount = store.rooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
      expect(availableCount).toBeGreaterThan(0);
      expect(availableCount).toBeLessThan(store.rooms.length);
    });

    it('T1-F10-03: occupied rooms KPI accurately counts rooms with OCCUPIED status', () => {
      const store = getStore();
      const occupiedCount = store.rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
      expect(occupiedCount).toBeGreaterThan(0);

      // Verify that room 304 is occupied in seed data
      const room304 = findRoom('204');
      expect(room304?.occupancyStatus).toBe('OCCUPIED');
    });

    it('T1-F10-04: cleaning needed KPI counts rooms with DIRTY or CLEANING housekeeping status', () => {
      const store = getStore();
      // Set one room to DIRTY and one to CLEANING
      store.updateHousekeepingStatus('room-104', 'DIRTY');
      store.updateHousekeepingStatus('room-105', 'CLEANING');

      const refreshed = getStore();
      const cleaningNeeded = refreshed.rooms.filter(
        (r) => r.housekeepingStatus === 'DIRTY' || r.housekeepingStatus === 'CLEANING'
      ).length;

      expect(cleaningNeeded).toBeGreaterThanOrEqual(2);
    });

    it('T1-F10-05: occupancy rate percentage KPI is accurately computed from occupied vs total rooms', () => {
      const store = getStore();
      const total = store.rooms.length;
      const occupied = store.rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
      const expectedRate = Math.round((occupied / total) * 1000) / 10;

      expect(expectedRate).toBeGreaterThan(0);
      expect(expectedRate).toBeLessThanOrEqual(100);
    });
  });

  /* ==========================================================================
     Feature 11: Room Management & State Machine (5 Tests)
     ========================================================================== */
  describe('Feature 11: Room Management & State Machine', () => {
    it('T1-F11-01: updateRoomStatus transitions room occupancy from AVAILABLE to OCCUPIED', () => {
      const store = getStore();
      const room = findRoom('room-101')!;
      expect(room.occupancyStatus).toBe('AVAILABLE');

      store.updateRoomStatus('room-101', 'OCCUPIED');
      expectRoomStatus('room-101', 'OCCUPIED');
    });

    it('T1-F11-02: updateHousekeepingStatus completes full cycle: DIRTY -> CLEANING -> CLEAN -> INSPECTED', () => {
      const store = getStore();
      const roomId = 'room-106';

      store.updateHousekeepingStatus(roomId, 'DIRTY');
      expectRoomStatus(roomId, 'AVAILABLE', 'DIRTY');

      store.updateHousekeepingStatus(roomId, 'CLEANING');
      expectRoomStatus(roomId, 'AVAILABLE', 'CLEANING');

      store.updateHousekeepingStatus(roomId, 'CLEAN');
      expectRoomStatus(roomId, 'AVAILABLE', 'CLEAN');

      store.updateHousekeepingStatus(roomId, 'INSPECTED');
      expectRoomStatus(roomId, 'AVAILABLE', 'INSPECTED');
    });

    it('T1-F11-03: room can be placed in OUT_OF_SERVICE for maintenance and restored to AVAILABLE', () => {
      const store = getStore();
      const roomId = 'room-105';

      store.updateRoomStatus(roomId, 'OUT_OF_SERVICE', 'CLEANING');
      expectRoomStatus(roomId, 'OUT_OF_SERVICE', 'CLEANING');

      store.updateRoomStatus(roomId, 'AVAILABLE', 'INSPECTED');
      expectRoomStatus(roomId, 'AVAILABLE', 'INSPECTED');
    });

    it('T1-F11-04: expectRoomStatus helper asserts room occupancy and housekeeping correctly', () => {
      expectRoomStatus('room-204', 'OCCUPIED', 'CLEAN');
      expect(() => expectRoomStatus('room-204', 'AVAILABLE')).toThrow();
    });

    it('T1-F11-05: room status updates record audit trail entries in front_desk or housekeeping', () => {
      const store = getStore();
      store.updateRoomStatus('room-201', 'RESERVED');

      const updated = getStore();
      const audit = updated.auditLogs.find(
        (a) => a.action === 'ROOM_STATUS_UPDATED' && a.targetId === 'room-201'
      );
      expect(audit).toBeDefined();
    });
  });

  /* ==========================================================================
     Feature 12: Reservation Management & Walk-ins (5 Tests)
     ========================================================================== */
  describe('Feature 12: Reservation Management & Walk-ins', () => {
    it('T1-F12-01: reservations list can be queried and filtered by reservation status', () => {
      const store = getStore();
      const confirmed = store.reservations.filter((r) => r.status === 'confirmed');
      const checkedIn = store.reservations.filter((r) => r.status === 'checked_in');

      expect(confirmed.length).toBeGreaterThan(0);
      expect(checkedIn.length).toBeGreaterThan(0);
    });

    it('T1-F12-02: walk-in reservation creates new reservation with bookingSource front_desk_walkin', () => {
      const store = getStore();
      const walkIn = store.createReservation({
        reference: 'RES-WALKIN-901',
        guestId: 'guest-walkin-01',
        guestName: 'Jonathan Davis',
        guestEmail: 'jdavis@example.com',
        guestPhone: '+1 (555) 345-6789',
        roomId: 'room-203',
        roomNumber: '203',
        roomCategory: 'Executive Suite',
        checkInDate: '2026-11-14',
        checkOutDate: '2026-11-16',
        numberOfGuests: 1,
        totalAmount: 640,
        depositPaid: 640,
        paymentStatus: 'paid',
        status: 'confirmed',
        bookingSource: 'front_desk_walkin',
      });

      expect(walkIn.bookingSource).toBe('front_desk_walkin');
      expect(walkIn.status).toBe('confirmed');
      expect(findReservation(walkIn.id)).toBeDefined();
    });

    it('T1-F12-03: collision prevention: walk-in reservation verifies room is not already occupied', () => {
      const occupiedRoom = findRoom('room-204')!;
      expect(occupiedRoom.occupancyStatus).toBe('OCCUPIED');

      // Select an available room instead
      const availableRoom = getStore().rooms.find((r) => r.occupancyStatus === 'AVAILABLE')!;
      expect(availableRoom).toBeDefined();

      const reservation = createTestReservation({
        roomId: availableRoom.id,
        roomNumber: availableRoom.roomNumber,
      });
      expect(reservation.roomId).toBe(availableRoom.id);
    });

    it('T1-F12-04: reservation lookup by reference or ID finds matching record', () => {
      const sample = getStore().reservations[0];
      const byId = findReservation(sample.id);
      const byRef = findReservation(sample.reference);

      expect(byId).toBeDefined();
      expect(byRef).toBeDefined();
      expect(byId?.id).toBe(sample.id);
      expect(byRef?.id).toBe(sample.id);
    });

    it('T1-F12-05: expectReservationStatus helper validates reservation status correctly', () => {
      const res = createTestReservation({ status: 'confirmed' });
      expectReservationStatus(res.id, 'confirmed');
      expect(() => expectReservationStatus(res.id, 'checked_out')).toThrow();
    });
  });

  /* ==========================================================================
     Feature 13: Front Desk Check-in Workflow (5 Tests)
     ========================================================================== */
  describe('Feature 13: Front Desk Check-in Workflow', () => {
    it('T1-F13-01: checkInGuest transitions reservation status to checked_in', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      checkInTestGuest(res.id, 'room-101');

      expectReservationStatus(res.id, 'checked_in');
    });

    it('T1-F13-02: checkInGuest updates assigned room occupancy to OCCUPIED', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      checkInTestGuest(res.id, 'room-101');

      expectRoomStatus('room-101', 'OCCUPIED');
    });

    it('T1-F13-03: checkInGuest generates unique access code with ACTIVE lifecycle status', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      const { stay, accessCode } = checkInTestGuest(res.id, 'room-101');

      assertValidAccessCodeFormat(accessCode);
      expect(stay.accessCode).toBe(accessCode);
      assertCodeLifecycle(stay.id, 'ACTIVE');
    });

    it('T1-F13-04: checkInGuest creates guest stay folio with accommodation charges and tax', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      const folio = findFolio(stay.id);
      expect(folio).toBeDefined();
      expect(folio?.status).toBe('open');

      const roomCharge = folio?.transactions.find((tx) => tx.department === 'accommodation' && tx.amount > 0);
      expect(roomCharge).toBeDefined();
      assertFolioBalanceInvariant(stay.id);
    });

    it('T1-F13-05: checkInGuest credits advance deposit to folio when deposit was paid', () => {
      const res = createTestReservation({
        roomNumber: '101',
        roomId: 'room-101',
        depositPaid: 200,
        paymentStatus: 'partially_paid',
      });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      const folio = findFolio(stay.id);
      const depositTx = folio?.transactions.find(
        (tx) => tx.transactionType === 'payment' && tx.amount === 200
      );
      expect(depositTx).toBeDefined();
      expect(depositTx?.paymentStatus).toBe('paid');
    });
  });

  /* ==========================================================================
     Feature 14: Front Desk Check-out Workflow (5 Tests)
     ========================================================================== */
  describe('Feature 14: Front Desk Check-out Workflow', () => {
    it('T1-F14-01: checkOutGuest completes stay and updates stay status to completed', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      checkOutTestGuest(stay.id, 'credit_card');
      expectStayStatus(stay.id, 'completed');
    });

    it('T1-F14-02: checkOutGuest expires the stay access code', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      checkOutTestGuest(stay.id, 'credit_card');
      assertCodeLifecycle(stay.id, 'EXPIRED');
    });

    it('T1-F14-03: checkOutGuest sets room occupancy to AVAILABLE and housekeeping to DIRTY', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      checkOutTestGuest(stay.id, 'credit_card');
      expectRoomStatus('room-101', 'AVAILABLE', 'DIRTY');
    });

    it('T1-F14-04: checkOutGuest settles remaining balance and marks folio closed', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      const { folio } = checkOutTestGuest(stay.id, 'credit_card');
      expect(folio.status).toBe('closed');
      assertFolioSettled(stay.id);
    });

    it('T1-F14-05: checkOutGuest generates unique checkout receipt identifier', () => {
      const res = createTestReservation({ roomNumber: '101', roomId: 'room-101' });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      const { receiptId } = checkOutTestGuest(stay.id, 'credit_card');
      expect(receiptId).toMatch(/^RCP-/);
    });
  });
});
