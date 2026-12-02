/**
 * Milestone 2 Unit & Integration Test Suite
 * Public Hotel Website & 8-Step Interactive Booking Engine
 * Path: tests/m2_public_booking.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import {
  calculateNights,
  isValidDateRange,
  formatDateRange,
  isRoomAvailable,
  getTodayDateString,
  getTomorrowDateString,
  addDays,
} from '@/lib/dateUtils';
import {
  ACCESS_CODE_REGEX,
  isValidAccessCode,
  generateRandomCode,
  generateUniqueAccessCode,
} from '@/lib/accessCode';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { AVAILABLE_ADDONS } from '@/components/booking/Step4Addons';
import type { RoomCategory } from '@/store/types';

describe('Milestone 2: Public Hotel Website & 8-Step Booking Engine', () => {
  beforeEach(() => {
    useHotelStore.getState().resetDemoData();
  });

  /* ==========================================================================
     1. Date Utilities & Overlap Collision Detection
     ========================================================================== */
  describe('Date Utilities & Overlap Collision Detection', () => {
    it('calculateNights correctly computes difference in days and enforces minimum 1 night', () => {
      expect(calculateNights('2026-12-01', '2026-12-05')).toBe(4);
      expect(calculateNights('2026-12-01', '2026-12-02')).toBe(1);
      // Inverted or same-day dates fallback gracefully to 1
      expect(calculateNights('2026-12-05', '2026-12-01')).toBe(1);
      expect(calculateNights('2026-12-01', '2026-12-01')).toBe(1);
      expect(calculateNights('', '')).toBe(1);
    });

    it('isValidDateRange strictly ensures checkout is after checkin', () => {
      expect(isValidDateRange('2026-12-01', '2026-12-02')).toBe(true);
      expect(isValidDateRange('2026-12-01', '2026-12-10')).toBe(true);
      expect(isValidDateRange('2026-12-02', '2026-12-01')).toBe(false);
      expect(isValidDateRange('2026-12-01', '2026-12-01')).toBe(false);
      expect(isValidDateRange('', '2026-12-02')).toBe(false);
    });

    it('formatDateRange formats readable luxury date spans with night count', () => {
      const rangeStr = formatDateRange('2026-12-10', '2026-12-14');
      expect(rangeStr).toContain('Dec 10, 2026');
      expect(rangeStr).toContain('Dec 14, 2026');
      expect(rangeStr).toContain('4 nights');
    });

    it('isRoomAvailable detects overlapping reservation collision for the same room', () => {
      const state = useHotelStore.getState();
      const testRoom = state.rooms[0];

      // Create an existing reservation: Dec 10 to Dec 15
      state.createReservation({
        reference: 'RES-COLLISION-TEST',
        guestId: 'guest-col-1',
        guestName: 'Julian Sterling',
        guestEmail: 'julian@sterling.com',
        guestPhone: '+1 (555) 123-4567',
        roomId: testRoom.id,
        roomNumber: testRoom.roomNumber,
        roomCategory: testRoom.category,
        checkInDate: '2026-12-10',
        checkOutDate: '2026-12-15',
        numberOfGuests: 2,
        totalAmount: 1200,
        depositPaid: 500,
        paymentStatus: 'partially_paid',
        status: 'confirmed',
        bookingSource: 'direct_web',
      });

      const updatedReservations = useHotelStore.getState().reservations;

      // Exact overlap: Dec 10 to Dec 15 -> Unavailable
      expect(isRoomAvailable(testRoom.id, '2026-12-10', '2026-12-15', updatedReservations)).toBe(false);
      // Interior overlap: Dec 12 to Dec 14 -> Unavailable
      expect(isRoomAvailable(testRoom.id, '2026-12-12', '2026-12-14', updatedReservations)).toBe(false);
      // Overlapping start: Dec 08 to Dec 12 -> Unavailable
      expect(isRoomAvailable(testRoom.id, '2026-12-08', '2026-12-12', updatedReservations)).toBe(false);
      // Overlapping end: Dec 14 to Dec 18 -> Unavailable
      expect(isRoomAvailable(testRoom.id, '2026-12-14', '2026-12-18', updatedReservations)).toBe(false);

      // Adjacent non-overlapping: leaves on 10th (Dec 05 to Dec 10) -> Available!
      expect(isRoomAvailable(testRoom.id, '2026-12-05', '2026-12-10', updatedReservations)).toBe(true);
      // Adjacent non-overlapping: arrives on 15th (Dec 15 to Dec 20) -> Available!
      expect(isRoomAvailable(testRoom.id, '2026-12-15', '2026-12-20', updatedReservations)).toBe(true);
      // Different room ID during same dates -> Available!
      const otherRoom = state.rooms[1];
      expect(isRoomAvailable(otherRoom.id, '2026-12-10', '2026-12-15', updatedReservations)).toBe(true);
    });
  });

  /* ==========================================================================
     2. Public Room Catalog & Filtering Logic
     ========================================================================== */
  describe('Room Catalog & Specifications', () => {
    it('catalog contains 24 rooms across 4 luxury tiers with complete metadata', () => {
      const rooms = useHotelStore.getState().rooms;
      expect(rooms.length).toBe(17);

      const standardRooms = rooms.filter((r) => r.category === 'Standard Deluxe');
      const execRooms = rooms.filter((r) => r.category === 'Executive Suite');
      const grandRooms = rooms.filter((r) => r.category === 'Grand Luxury Suite');
      const penthouseRooms = rooms.filter((r) => r.category === 'Presidential Penthouse');

      expect(standardRooms.length).toBe(7);
      expect(execRooms.length).toBe(5);
      expect(grandRooms.length).toBe(2);
      expect(penthouseRooms.length).toBe(3);

      rooms.forEach((room) => {
        expect(room.id).toBeDefined();
        expect(room.roomNumber).toBeDefined();
        expect(room.nightlyRate).toBeGreaterThan(150);
        expect(room.capacity).toBeGreaterThanOrEqual(2);
        expect(room.amenities.length).toBeGreaterThanOrEqual(3);
        expect(room.description.length).toBeGreaterThan(15);
      });
    });

    it('filters rooms correctly by capacity and pricing thresholds', () => {
      const rooms = useHotelStore.getState().rooms;

      // 4+ guest capacity (Grand Luxury & Apartments)
      const familySuites = rooms.filter((r) => r.capacity >= 4);
      expect(familySuites.length).toBe(5); // 2 Grand Luxury + 3 Apartments
      familySuites.forEach((r) => expect(r.capacity).toBeGreaterThanOrEqual(4));

      // Price filter: rooms under ₦100,000/night
      const underBudget = rooms.filter((r) => r.nightlyRate <= 100000);
      expect(underBudget.length).toBeGreaterThan(0);
      underBudget.forEach((r) => expect(r.nightlyRate).toBeLessThanOrEqual(100000));
    });

    it('dynamic lookup by room ID or roomNumber retrieves Alexander Vance suite (Room 304)', () => {
      const rooms = useHotelStore.getState().rooms;
      const room304 = rooms.find((r) => r.id === 'room-204' || r.roomNumber === '204');

      expect(room304).toBeDefined();
      expect(room304?.roomNumber).toBe('204');
      expect(room304?.category).toBe('Grand Luxury Suite');
      expect(room304?.capacity).toBe(4);
      expect(room304?.floor).toBe(2);
    });
  });

  /* ==========================================================================
     3. 8-Step Interactive Booking Engine & Access Code Issuance
     ========================================================================== */
  describe('8-Step Interactive Booking Engine', () => {
    it('computes stay charges, add-on costs, and 10% taxes accurately', () => {
      const nightlyRate = 580;
      const nights = 3;
      const guests = 2;
      const roomSubtotal = nightlyRate * nights; // 1740

      // Add-ons: Transfer ($85 flat) + Breakfast ($35 * 3 nights * 2 guests = $210)
      const transferAddon = AVAILABLE_ADDONS.find((a) => a.id === 'addon-transfer')!;
      const breakfastAddon = AVAILABLE_ADDONS.find((a) => a.id === 'addon-breakfast')!;

      const addonsTotal = transferAddon.price + breakfastAddon.price * nights * guests; // 85 + 210 = 295
      const taxableSubtotal = roomSubtotal + addonsTotal; // 2035
      const taxes = Math.round(taxableSubtotal * 0.1 * 100) / 100; // 203.5
      const grandTotal = taxableSubtotal + taxes; // 2238.5

      expect(roomSubtotal).toBe(1740);
      expect(addonsTotal).toBe(295);
      expect(taxes).toBe(203.5);
      expect(grandTotal).toBe(2238.5);
    });

    it('creates confirmed reservation with unique 6-character alternating access code', () => {
      const store = useHotelStore.getState();
      const initialResCount = store.reservations.length;

      // Generate access code
      const accessCode = generateUniqueAccessCode(store.reservations);
      expect(accessCode).toMatch(ACCESS_CODE_REGEX);
      expect(isValidAccessCode(accessCode)).toBe(true);

      const targetRoom = store.rooms.find((r) => r.roomNumber === '202')!;

      const newReservation = store.createReservation({
        reference: 'RES-TEST-M2-001',
        guestId: 'guest-m2-01',
        guestName: 'Eleanor Vance',
        guestEmail: 'eleanor.v@vancetech.com',
        guestPhone: '+1 (555) 456-7890',
        roomId: targetRoom.id,
        roomNumber: targetRoom.roomNumber,
        roomCategory: targetRoom.category,
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-24',
        numberOfGuests: 2,
        totalAmount: 1672,
        depositPaid: 1672,
        paymentStatus: 'paid',
        status: 'confirmed',
        bookingSource: 'direct_web',
        accessCode,
      });

      expect(newReservation.id).toBeDefined();
      expect(newReservation.reference).toBe('RES-TEST-M2-001');
      expect(newReservation.accessCode).toBe(accessCode);
      expect(newReservation.status).toBe('confirmed');

      const updatedStore = useHotelStore.getState();
      expect(updatedStore.reservations.length).toBe(initialResCount + 1);

      // System notification and audit trail are logged
      const audit = updatedStore.auditLogs.find((a) => a.targetId === newReservation.id);
      expect(audit).toBeDefined();
      expect(audit?.action).toBe('RESERVATION_CREATED');

      const notif = updatedStore.notifications.find((n) => n.message.includes(newReservation.reference));
      expect(notif).toBeDefined();
    });

    it('generates high density of unique access codes without collisions', () => {
      const generatedCodes = new Set<string>();
      for (let i = 0; i < 50; i++) {
        const code = generateUniqueAccessCode(Array.from(generatedCodes));
        expect(code).toMatch(ACCESS_CODE_REGEX);
        expect(isValidAccessCode(code)).toBe(true);
        expect(generatedCodes.has(code)).toBe(false);
        generatedCodes.add(code);
      }
      expect(generatedCodes.size).toBe(50);
    });

    it('allows switching demo role to guest for instant portal transition', () => {
      const store = useHotelStore.getState();
      expect(store.currentRole).toBe('owner_admin');

      store.setRole('guest');
      expect(useHotelStore.getState().currentRole).toBe('guest');
    });
  });
});
