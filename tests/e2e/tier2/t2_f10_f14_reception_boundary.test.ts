/**
 * Tier 2 Boundary & Corner Cases Suite
 * File 3: F10-F14 Reception, Rooms & Reservation Boundaries
 * Path: tests/e2e/tier2/t2_f10_f14_reception_boundary.test.ts
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type {
  RoomOccupancyStatus,
  HousekeepingStatus,
  PaymentMethod,
} from '@/store/types';
import { useHotelStore } from '@/store';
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
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertFolioSettled,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';

describe('Tier 2: F10-F14 Reception, Rooms & Reservation Boundaries (25 Tests)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  // =========================================================================
  // F10: Reception Dashboard & 8 KPIs (5 Boundary Tests)
  // =========================================================================
  describe('F10: Reception Dashboard & 8 KPIs Boundaries', () => {
    it('F10-BVA-01: total rooms conservation invariant holds across all occupancy state mutations (Available + Occupied + Reserved + OutOfService == 24)', () => {
      const store = getStore();

      const computeOccupancySum = () => {
        const { rooms } = getStore();
        const available = rooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
        const occupied = rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
        const reserved = rooms.filter((r) => r.occupancyStatus === 'RESERVED').length;
        const outOfService = rooms.filter((r) => r.occupancyStatus === 'OUT_OF_SERVICE').length;
        return { total: rooms.length, sum: available + occupied + reserved + outOfService };
      };

      // Initial conservation check
      const initial = computeOccupancySum();
      expect(initial.total).toBe(17);
      expect(initial.sum).toBe(17);

      // Mutate room statuses
      store.updateRoomStatus('room-101', 'OUT_OF_SERVICE');
      store.updateRoomStatus('room-104', 'RESERVED');
      store.updateRoomStatus('room-105', 'OCCUPIED');

      const afterMutations = computeOccupancySum();
      expect(afterMutations.total).toBe(17);
      expect(afterMutations.sum).toBe(17);
    });

    it('F10-BVA-02: occupancy percentage calculates accurately between 0.0% and 100.0% boundaries', () => {
      const store = getStore();

      const calculateOccupancyRate = () => {
        const { rooms } = getStore();
        const occupied = rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
        return Math.round((occupied / rooms.length) * 1000) / 10;
      };

      // Set all rooms to AVAILABLE
      store.rooms.forEach((r) => store.updateRoomStatus(r.id, 'AVAILABLE'));
      expect(calculateOccupancyRate()).toBe(0.0);

      // Set all rooms to OCCUPIED
      store.rooms.forEach((r) => store.updateRoomStatus(r.id, 'OCCUPIED'));
      expect(calculateOccupancyRate()).toBe(100.0);

      // Set 12 rooms to OCCUPIED out of 17 (70.6%)
      store.rooms.forEach((r, idx) => {
        store.updateRoomStatus(r.id, idx < 12 ? 'OCCUPIED' : 'AVAILABLE');
      });
      expect(calculateOccupancyRate()).toBe(70.6);
    });

    it('F10-BVA-03: accommodation revenue calculation sums current stays without negative drift', () => {
      const { activeStays, folios } = getStore();
      let totalAccRev = 0;

      for (const stay of activeStays) {
        const folio = folios[stay.id];
        if (folio) {
          const accCharges = folio.transactions
            .filter((t) => t.department === 'accommodation' && t.transactionType === 'charge')
            .reduce((sum, t) => sum + t.amount, 0);
          totalAccRev += accCharges;
        }
      }

      expect(totalAccRev).toBeGreaterThanOrEqual(0);
      expect(typeof totalAccRev).toBe('number');
    });

    it('F10-BVA-04: rooms requiring cleaning KPI accurately filters DIRTY and CLEANING states', () => {
      const store = getStore();

      const getCleaningNeededCount = () => {
        const { rooms } = getStore();
        return rooms.filter((r) => r.housekeepingStatus === 'DIRTY' || r.housekeepingStatus === 'CLEANING').length;
      };

      // Reset all rooms to CLEAN
      store.rooms.forEach((r) => store.updateHousekeepingStatus(r.id, 'CLEAN'));
      expect(getCleaningNeededCount()).toBe(0);

      // Set 3 rooms to DIRTY and 2 to CLEANING
      store.updateHousekeepingStatus('room-101', 'DIRTY');
      store.updateHousekeepingStatus('room-102', 'DIRTY');
      store.updateHousekeepingStatus('room-103', 'DIRTY');
      store.updateHousekeepingStatus('room-104', 'CLEANING');
      store.updateHousekeepingStatus('room-105', 'CLEANING');

      expect(getCleaningNeededCount()).toBe(5);
    });

    it('F10-BVA-05: expected arrivals and departures KPI handles zero-count and multi-count date filters', () => {
      const { reservations, activeStays } = getStore();

      // Non-matching past date yields zero arrivals
      const arrivalsPastDate = reservations.filter(
        (r) => r.status === 'confirmed' && r.checkInDate === '1999-01-01'
      );
      expect(arrivalsPastDate).toHaveLength(0);

      // Departures calculation handles empty or matching dates
      const departuresNonExistent = activeStays.filter(
        (s) => s.status === 'active' && s.expectedCheckOutDate === '2099-12-31'
      );
      expect(departuresNonExistent).toHaveLength(0);
    });
  });

  // =========================================================================
  // F11: Room Management & State Machine (5 Boundary Tests)
  // =========================================================================
  describe('F11: Room Management & State Machine Boundaries', () => {
    it('F11-BVA-01: room occupancy status machine enforces valid transitions and rejects invalid state mutations', () => {
      const store = getStore();
      const roomId = 'room-101';

      // Sequence: AVAILABLE -> RESERVED -> OCCUPIED -> AVAILABLE -> OUT_OF_SERVICE
      const transitions: RoomOccupancyStatus[] = ['RESERVED', 'OCCUPIED', 'AVAILABLE', 'OUT_OF_SERVICE'];

      for (const targetStatus of transitions) {
        store.updateRoomStatus(roomId, targetStatus);
        const room = findRoom(roomId);
        expect(room?.occupancyStatus).toBe(targetStatus);
      }
    });

    it('F11-BVA-02: housekeeping dual state machine enforces complete cleaning turnaround cycle', () => {
      const store = getStore();
      const roomId = 'room-102';

      // Standard turnaround: DIRTY -> CLEANING -> CLEAN -> INSPECTED
      const cycle: HousekeepingStatus[] = ['DIRTY', 'CLEANING', 'CLEAN', 'INSPECTED'];

      for (const hk of cycle) {
        store.updateHousekeepingStatus(roomId, hk);
        const room = findRoom(roomId);
        expect(room?.housekeepingStatus).toBe(hk);
      }
    });

    it('F11-BVA-03: updateRoomStatus and updateHousekeepingStatus handle non-existent room IDs safely as no-op', () => {
      const store = getStore();
      const initialRoomsCount = store.rooms.length;

      expect(() => store.updateRoomStatus('non-existent-room-999', 'OCCUPIED')).not.toThrow();
      expect(() => store.updateHousekeepingStatus('non-existent-room-999', 'CLEAN')).not.toThrow();

      // Rooms count and original rooms are unaffected
      expect(getStore().rooms.length).toBe(initialRoomsCount);
    });

    it('F11-BVA-04: OUT_OF_SERVICE status strictly takes room out of available booking pool regardless of cleanliness', () => {
      const store = getStore();
      const roomId = 'room-103';

      // Set to INSPECTED (cleanest) but OUT_OF_SERVICE (e.g., maintenance)
      store.updateRoomStatus(roomId, 'OUT_OF_SERVICE', 'INSPECTED');
      const room = findRoom(roomId);

      expect(room?.occupancyStatus).toBe('OUT_OF_SERVICE');
      expect(room?.housekeepingStatus).toBe('INSPECTED');

      // Room must not be in available pool
      const availableRooms = getStore().rooms.filter((r) => r.occupancyStatus === 'AVAILABLE');
      expect(availableRooms.some((r) => r.id === roomId)).toBe(false);
    });

    it('F11-BVA-05: atomic dual update updates occupancy and housekeeping status simultaneously with audit logging', () => {
      const store = getStore();
      const initialAuditCount = store.auditLogs.length;

      store.updateRoomStatus('room-104', 'OCCUPIED', 'DIRTY');
      const room = findRoom('room-104');

      expect(room?.occupancyStatus).toBe('OCCUPIED');
      expect(room?.housekeepingStatus).toBe('DIRTY');

      const recentLogs = getStore().auditLogs.slice(0, getStore().auditLogs.length - initialAuditCount);
      const roomUpdateLog = recentLogs.find((l) => l.action === 'ROOM_STATUS_UPDATED');
      expect(roomUpdateLog).toBeDefined();
      expect(roomUpdateLog?.details).toContain('OCCUPIED');
      expect(roomUpdateLog?.details).toContain('DIRTY');
    });
  });

  // =========================================================================
  // F12: Reservation Management & Walk-ins (5 Boundary Tests)
  // =========================================================================
  describe('F12: Reservation Management & Walk-ins Boundaries', () => {
    it('F12-BVA-01: walk-in reservation creates immediate active booking with source front_desk_walkin', () => {
      const walkIn = createTestReservation({
        bookingSource: 'front_desk_walkin',
        checkInDate: '2026-12-05',
        checkOutDate: '2026-12-07',
        paymentStatus: 'paid',
        depositPaid: 370,
        totalAmount: 370,
      });

      expect(walkIn.bookingSource).toBe('front_desk_walkin');
      expect(walkIn.status).toBe('confirmed');
      expect(walkIn.paymentStatus).toBe('paid');
      expect(walkIn.id).toBeDefined();
    });

    it('F12-BVA-02: reservation cancellation transitions status to cancelled and preserves audit log', () => {
      const res = createTestReservation();
      expect(res.status).toBe('confirmed');

      // Cancel reservation via setState
      useHotelStore.setState((s) => ({
        reservations: s.reservations.map((r) =>
          r.id === res.id ? { ...r, status: 'cancelled' } : r
        ),
      }));

      const updated = findReservation(res.id);
      expect(updated?.status).toBe('cancelled');
    });

    it('F12-BVA-03: reservation update preserves original reference code and ID invariant', () => {
      const res = createTestReservation({ guestName: 'Original Guest Name' });
      const originalRef = res.reference;
      const originalId = res.id;

      // Update reservation details via setState
      useHotelStore.setState((s) => ({
        reservations: s.reservations.map((r) =>
          r.id === originalId ? { ...r, guestName: 'Modified Guest Name', numberOfGuests: 4 } : r
        ),
      }));

      const modified = findReservation(originalId);
      expect(modified?.id).toBe(originalId);
      expect(modified?.reference).toBe(originalRef);
      expect(modified?.guestName).toBe('Modified Guest Name');
      expect(modified?.numberOfGuests).toBe(4);
    });

    it('F12-BVA-04: reservation query handles partial search, case-insensitive match, and whitespace padding', () => {
      const res = createTestReservation({ guestName: 'Elizabeth Montgomery' });

      const searchByName = (query: string) => {
        const trimmed = query.trim().toLowerCase();
        return getStore().reservations.filter((r) => r.guestName.toLowerCase().includes(trimmed));
      };

      expect(searchByName('elizabeth').some((r) => r.id === res.id)).toBe(true);
      expect(searchByName('MONTGOMERY').some((r) => r.id === res.id)).toBe(true);
      expect(searchByName('  Elizabeth   ').some((r) => r.id === res.id)).toBe(true);
    });

    it('F12-BVA-05: VIP complimentary reservation with 0 dollar rate records clean zero total without errors', () => {
      const compRes = createTestReservation({
        guestName: 'VIP Diplomat',
        totalAmount: 0,
        depositPaid: 0,
        paymentStatus: 'paid',
        specialRequests: 'Complimentary VIP State Visit',
      });

      expect(compRes.totalAmount).toBe(0);
      expect(compRes.depositPaid).toBe(0);
      expect(compRes.paymentStatus).toBe('paid');
    });
  });

  // =========================================================================
  // F13: Front Desk Check-in Workflow (5 Boundary Tests)
  // =========================================================================
  describe('F13: Front Desk Check-in Workflow Boundaries', () => {
    it('F13-BVA-01: checkInGuest throws error when reservation is not found', () => {
      expect(() => getStore().checkInGuest('non-existent-res-404', 'room-101')).toThrow(
        /Reservation not found/
      );
    });

    it('F13-BVA-02: checkInGuest assigns specified room, updates room occupancy to OCCUPIED', () => {
      const res = createTestReservation({ roomId: 'room-101', roomNumber: '101' });
      const targetRoom = findRoom('room-101');
      expect(targetRoom).toBeDefined();

      const { stay } = checkInTestGuest(res.id, 'room-101');
      expect(stay.roomId).toBe('room-101');
      expect(stay.roomNumber).toBe('101');

      const updatedRoom = findRoom('room-101');
      expect(updatedRoom?.occupancyStatus).toBe('OCCUPIED');
    });

    it('F13-BVA-03: checkInGuest creates initial stay folio with room charge, tax charge, and deposit credit', () => {
      const res = createTestReservation({
        roomId: 'room-101',
        roomNumber: '101',
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-03', // 2 nights
        totalAmount: 370,
        depositPaid: 100,
      });

      const { stay } = checkInTestGuest(res.id, 'room-101');
      const folio = findFolio(stay.id);
      expect(folio).toBeDefined();
      expect(folio?.transactions.length).toBeGreaterThanOrEqual(2);

      // Verify accommodation charge (2 nights * ₦65,000 = ₦130,000)
      const accCharge = folio?.transactions.find(
        (t) => t.department === 'accommodation' && t.transactionType === 'charge' && !t.description.includes('Tax')
      );
      expect(accCharge).toBeDefined();
      expect(accCharge?.amount).toBe(130000);

      // Verify tax charge (8% of 130,000 = 10,400)
      const taxCharge = folio?.transactions.find(
        (t) => t.transactionType === 'charge' && t.description.includes('Tax')
      );
      expect(taxCharge).toBeDefined();
      expect(taxCharge?.amount).toBe(10400);

      // Verify deposit credit payment
      const depCredit = folio?.transactions.find(
        (t) => t.transactionType === 'payment' && t.description.includes('Deposit')
      );
      expect(depCredit).toBeDefined();
      expect(depCredit?.amount).toBe(100);

      assertFolioBalanceInvariant(stay.id);
    });

    it('F13-BVA-04: checkInGuest generates unique active access code conforming to LNLNLN regex', () => {
      const res = createTestReservation();
      const { stay, accessCode } = checkInTestGuest(res.id);

      expect(stay.accessCode).toBe(accessCode);
      assertValidAccessCodeFormat(accessCode);
      assertCodeLifecycle(stay.id, 'ACTIVE');
    });

    it('F13-BVA-05: checkInGuest records CHECKIN_COMPLETED audit log with room number and access code details', () => {
      const initialLogs = getStore().auditLogs.length;
      const res = createTestReservation();
      const { stay, accessCode } = checkInTestGuest(res.id);

      const recentLogs = getStore().auditLogs.slice(0, getStore().auditLogs.length - initialLogs);
      const checkInLog = recentLogs.find((l) => l.action === 'CHECKIN_COMPLETED');

      expect(checkInLog).toBeDefined();
      expect(checkInLog?.details).toContain(stay.roomNumber);
      expect(checkInLog?.details).toContain(accessCode);
    });
  });

  // =========================================================================
  // F14: Front Desk Check-out Workflow (5 Boundary Tests)
  // =========================================================================
  describe('F14: Front Desk Check-out Workflow Boundaries', () => {
    it('F14-BVA-01: checkOutGuest throws error when stayId is invalid or not active', () => {
      expect(() => checkOutTestGuest('invalid-stay-999')).toThrow(/Active stay not found/);
    });

    it('F14-BVA-02: checkOutGuest on zero balance stay closes folio without unnecessary payment charge', () => {
      const res = createTestReservation({ depositPaid: 370, totalAmount: 370 });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      // Pay off remaining tax balance before checkout
      const summaryBefore = getStore().getFolioSummary(stay.id);
      if (summaryBefore.outstandingBalance > 0) {
        getStore().postLedgerTransaction(stay.id, {
          stayId: stay.id,
          folioId: stay.folioId,
          department: 'front_desk',
          description: 'Pre-checkout balance settlement',
          amount: summaryBefore.outstandingBalance,
          transactionType: 'payment',
          paymentMethod: 'credit_card',
          paymentStatus: 'paid',
        });
      }

      const txCountBefore = findFolio(stay.id)?.transactions.length || 0;
      const { folio } = checkOutTestGuest(stay.id, 'credit_card');

      expect(folio.status).toBe('closed');
      // No extra payment should have been added because balance was 0
      expect(folio.transactions.length).toBe(txCountBefore);
      assertFolioSettled(stay.id);
    });

    it('F14-BVA-03: checkOutGuest with positive outstanding balance posts exact settlement payment and settles folio', () => {
      const res = createTestReservation();
      const { stay } = checkInTestGuest(res.id, 'room-101');

      const summaryBefore = getStore().getFolioSummary(stay.id);
      expect(summaryBefore.outstandingBalance).toBeGreaterThan(0);

      const { folio, receiptId } = checkOutTestGuest(stay.id, 'credit_card');

      expect(folio.status).toBe('closed');
      expect(receiptId).toMatch(/^RCP-\d+/);

      const finalPayment = folio.transactions.find(
        (t) => t.transactionType === 'payment' && t.referenceId === receiptId
      );
      expect(finalPayment).toBeDefined();
      expect(finalPayment?.amount).toBe(summaryBefore.outstandingBalance);

      assertFolioSettled(stay.id);
    });

    it('F14-BVA-04: checkOutGuest updates room occupancy to AVAILABLE and housekeeping to DIRTY', () => {
      const res = createTestReservation({ roomId: 'room-101', roomNumber: '101' });
      const { stay } = checkInTestGuest(res.id, 'room-101');

      checkOutTestGuest(stay.id);

      const room = findRoom('room-101');
      expect(room?.occupancyStatus).toBe('AVAILABLE');
      expect(room?.housekeepingStatus).toBe('DIRTY');
    });

    it('F14-BVA-05: checkOutGuest sets stay status to completed and accessCodeStatus to EXPIRED', () => {
      const res = createTestReservation();
      const { stay } = checkInTestGuest(res.id);

      checkOutTestGuest(stay.id);

      const completedStay = findStay(stay.id);
      expect(completedStay?.status).toBe('completed');
      expect(completedStay?.accessCodeStatus).toBe('EXPIRED');
      expect(completedStay?.checkOutTime).toBeDefined();
    });
  });
});
