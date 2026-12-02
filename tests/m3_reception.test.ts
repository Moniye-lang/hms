import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import {
  computeReceptionKPIs,
  isRoomAvailableForDates,
  doDatesOverlap,
  getNextHousekeepingStatus,
  getHousekeepingActionLabel,
} from '@/components/reception/receptionUtils';
import type { Room, Reservation, Stay } from '@/store/types';

describe('Milestone 3 Reception Operations: Utility & Invariant Engine', () => {
  beforeEach(() => {
    useHotelStore.getState().resetDemoData();
  });

  describe('Date Collision & Room Availability Logic (F13)', () => {
    it('doDatesOverlap correctly detects overlaps and non-overlapping boundary dates', () => {
      // Overlapping ranges
      expect(doDatesOverlap('2026-11-14', '2026-11-17', '2026-11-15', '2026-11-18')).toBe(true);
      expect(doDatesOverlap('2026-11-14', '2026-11-20', '2026-11-15', '2026-11-17')).toBe(true);
      expect(doDatesOverlap('2026-11-15', '2026-11-17', '2026-11-14', '2026-11-20')).toBe(true);

      // Non-overlapping same-day turnaround (checkout at 11 AM, next checkin at 3 PM)
      expect(doDatesOverlap('2026-11-14', '2026-11-16', '2026-11-16', '2026-11-18')).toBe(false);
      expect(doDatesOverlap('2026-11-18', '2026-11-20', '2026-11-16', '2026-11-18')).toBe(false);

      // Disjoint dates
      expect(doDatesOverlap('2026-11-10', '2026-11-12', '2026-11-15', '2026-11-18')).toBe(false);
    });

    it('isRoomAvailableForDates enforces collision prevention across active stays and confirmed reservations', () => {
      const state = useHotelStore.getState();

      // Room 304 is occupied by Alexander Vance until 2026-11-16
      const isRoom304AvailDuringStay = isRoomAvailableForDates(
        'room-204',
        '2026-11-14',
        '2026-11-17',
        state.reservations,
        state.activeStays,
        state.rooms
      );
      expect(isRoom304AvailDuringStay).toBe(false);

      // Room 304 should be available after Vance check-out date (from 2026-11-16 to 2026-11-18)
      // provided no other confirmed reservation exists for Room 304
      const isRoom304AvailAfter = isRoomAvailableForDates(
        'room-204',
        '2026-11-16',
        '2026-11-18',
        state.reservations,
        state.activeStays,
        state.rooms
      );
      expect(isRoom304AvailAfter).toBe(true);

      // Room marked OUT_OF_SERVICE must always return false
      state.updateRoomStatus('room-101', 'OUT_OF_SERVICE');
      const updatedRooms = useHotelStore.getState().rooms;
      const isOosAvail = isRoomAvailableForDates(
        'room-101',
        '2026-11-25',
        '2026-11-28',
        state.reservations,
        state.activeStays,
        updatedRooms
      );
      expect(isOosAvail).toBe(false);
    });
  });

  describe('Housekeeping Dual State Machine (F11)', () => {
    it('cycles through DIRTY -> CLEANING -> CLEAN -> INSPECTED correctly', () => {
      expect(getNextHousekeepingStatus('DIRTY')).toBe('CLEANING');
      expect(getNextHousekeepingStatus('CLEANING')).toBe('CLEAN');
      expect(getNextHousekeepingStatus('CLEAN')).toBe('INSPECTED');
      expect(getNextHousekeepingStatus('INSPECTED')).toBe('DIRTY');

      expect(getHousekeepingActionLabel('DIRTY')).toBe('Start Cleaning');
      expect(getHousekeepingActionLabel('CLEANING')).toBe('Mark as Clean');
      expect(getHousekeepingActionLabel('CLEAN')).toBe('Inspect & Approve');
    });

    it('store updates housekeeping status without affecting occupancy status', () => {
      const store = useHotelStore.getState();
      const targetRoom = store.rooms[0];
      const initialOccupancy = targetRoom.occupancyStatus;

      store.updateHousekeepingStatus(targetRoom.id, 'CLEANING');
      let room = useHotelStore.getState().rooms.find((r) => r.id === targetRoom.id);
      expect(room?.housekeepingStatus).toBe('CLEANING');
      expect(room?.occupancyStatus).toBe(initialOccupancy);

      store.updateHousekeepingStatus(targetRoom.id, 'CLEAN');
      room = useHotelStore.getState().rooms.find((r) => r.id === targetRoom.id);
      expect(room?.housekeepingStatus).toBe('CLEAN');
      expect(room?.occupancyStatus).toBe(initialOccupancy);

      store.updateHousekeepingStatus(targetRoom.id, 'INSPECTED');
      room = useHotelStore.getState().rooms.find((r) => r.id === targetRoom.id);
      expect(room?.housekeepingStatus).toBe('INSPECTED');
      expect(room?.occupancyStatus).toBe(initialOccupancy);
    });
  });

  describe('Front Desk 8 Operational KPIs (F10)', () => {
    it('dynamically computes all 8 KPI metrics from state', () => {
      const state = useHotelStore.getState();
      const kpis = computeReceptionKPIs(
        state.rooms,
        state.reservations,
        state.activeStays,
        state.folios,
        '2026-11-14'
      );

      expect(kpis.totalRooms).toBe(17);
      expect(kpis.availableRooms).toBeGreaterThan(0);
      expect(kpis.occupiedRooms).toBe(6); // 6 initial active stays
      expect(kpis.reservedRooms).toBeGreaterThanOrEqual(0);
      expect(kpis.roomsNeedingCleaning).toBeGreaterThanOrEqual(0);
      expect(typeof kpis.expectedArrivalsToday).toBe('number');
      expect(typeof kpis.expectedDeparturesToday).toBe('number');
      expect(kpis.occupancyRate).toBe(Math.round((6 / 17) * 100)); // 35%
      expect(kpis.todayAccommodationRevenue).toBeGreaterThan(0);
    });
  });

  describe('Walk-In Booking Workflow (F13)', () => {
    it('creates walk-in reservation and executes immediate check-in with dynamic access code', () => {
      const store = useHotelStore.getState();

      // Ensure room 204 is AVAILABLE and CLEAN
      store.updateRoomStatus('room-204', 'AVAILABLE', 'CLEAN');

      const walkInData: Omit<Reservation, 'id' | 'createdAt'> = {
        reference: 'RES-WALKIN-999',
        guestId: 'guest-walkin-999',
        guestName: 'Lady Genevieve Sterling',
        guestEmail: 'genevieve@sterling.co.uk',
        guestPhone: '+44 20 7946 0888',
        roomId: 'room-204',
        roomNumber: '204',
        roomCategory: 'Executive Suite',
        checkInDate: '2026-11-14',
        checkOutDate: '2026-11-17',
        numberOfGuests: 2,
        totalAmount: 1020,
        depositPaid: 500,
        paymentStatus: 'partially_paid',
        status: 'confirmed',
        bookingSource: 'front_desk_walkin',
      };

      const res = store.createReservation(walkInData);
      expect(res.id).toBeDefined();
      expect(res.bookingSource).toBe('front_desk_walkin');

      // Check In Immediately
      const { stay, accessCode } = store.checkInGuest(res.id, 'room-204');
      expect(stay.status).toBe('active');
      expect(stay.accessCodeStatus).toBe('ACTIVE');
      expect(stay.roomNumber).toBe('204');
      expect(accessCode).toMatch(/^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$/);

      // Verify room status transitioned to OCCUPIED
      const updatedRoom = useHotelStore.getState().rooms.find((r) => r.id === 'room-204');
      expect(updatedRoom?.occupancyStatus).toBe('OCCUPIED');
    });
  });

  describe('Check-Out & Settlement Workflow (F14)', () => {
    it('closes stay, settles folio, expires access code, and sets room to AVAILABLE and DIRTY', () => {
      const store = useHotelStore.getState();
      const activeStay = store.activeStays.find((s) => s.roomNumber === '102');
      expect(activeStay).toBeDefined();

      const { folio, receiptId } = store.checkOutGuest(activeStay!.id, 'credit_card');

      expect(folio.status).toBe('closed');
      expect(receiptId).toMatch(/^RCP-/);

      // Verify stay completed and access code expired
      const updatedStay = useHotelStore.getState().activeStays.find((s) => s.id === activeStay!.id);
      expect(updatedStay?.status).toBe('completed');
      expect(updatedStay?.accessCodeStatus).toBe('EXPIRED');

      // Verify room transitioned to AVAILABLE and DIRTY
      const updatedRoom = useHotelStore.getState().rooms.find((r) => r.roomNumber === '102');
      expect(updatedRoom?.occupancyStatus).toBe('AVAILABLE');
      expect(updatedRoom?.housekeepingStatus).toBe('DIRTY');
    });
  });
});
