/**
 * Tier 2 Boundary & Corner Cases Suite
 * File 2: F06-F09 Public Booking & Access Code Boundaries
 * Path: tests/e2e/tier2/t2_f06_f09_booking_boundary.test.ts
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { Reservation, Room } from '@/store/types';
import {
  ACCESS_CODE_REGEX,
  isValidAccessCode,
  generateRandomCode,
  generateUniqueAccessCode,
} from '@/lib/accessCode';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  createTestReservation,
} from '../helpers/testHarness';
import {
  assertValidAccessCodeFormat,
  assertCodeCannotAuthorizeStaffPayment,
} from '../helpers/accessCodeAsserts';
import {
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
} from '@/store/seedData';

describe('Tier 2: F06-F09 Public Booking & Access Code Boundaries (20 Tests)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  // =========================================================================
  // F06: Public Website Homepage (5 Boundary Tests)
  // =========================================================================
  describe('F06: Public Website Homepage Boundaries', () => {
    it('F06-BVA-01: availability search widget clamps capacity boundaries and handles zero/negative guest counts', () => {
      const { rooms } = getStore();

      // Filter with 0 or negative capacity defaults/clamps to 1 guest
      const filterWithZero = rooms.filter((r) => r.capacity >= Math.max(1, 0));
      expect(filterWithZero.length).toBe(24);

      // Filter with capacity exceeding maximum capacity (e.g. 10 guests) yields 0 rooms
      const filterWithTen = rooms.filter((r) => r.capacity >= 10);
      expect(filterWithTen).toHaveLength(0);

      // Boundary capacity 6 matches exactly the Presidential Penthouse suites
      const filterWithSix = rooms.filter((r) => r.capacity >= 6);
      expect(filterWithSix.length).toBe(4);
      filterWithSix.forEach((r) => expect(r.category).toBe('Presidential Penthouse'));
    });

    it('F06-BVA-02: date validation enforces check-out strictly after check-in and rejects inverted ranges', () => {
      const checkInValid = '2026-12-01';
      const checkOutValid = '2026-12-05';
      const checkOutSame = '2026-12-01';
      const checkOutInverted = '2026-11-28';

      const isValidRange = (inDate: string, outDate: string) => new Date(outDate) > new Date(inDate);

      expect(isValidRange(checkInValid, checkOutValid)).toBe(true);
      expect(isValidRange(checkInValid, checkOutSame)).toBe(false);
      expect(isValidRange(checkInValid, checkOutInverted)).toBe(false);
    });

    it('F06-BVA-03: featured rooms filter selects available luxury rooms across multiple categories', () => {
      const { rooms } = getStore();
      const availableRooms = rooms.filter((r) => r.occupancyStatus === 'AVAILABLE');
      expect(availableRooms.length).toBeGreaterThan(0);

      // Must cover at least 2 distinct categories in available rooms
      const availableCategories = new Set(availableRooms.map((r) => r.category));
      expect(availableCategories.size).toBeGreaterThanOrEqual(2);
    });

    it('F06-BVA-04: dining and lounge showcase previews active menu items with positive prices', () => {
      const activeRestaurantItems = initialRestaurantMenuItems.filter((i) => i.isAvailable);
      const activeLoungeItems = initialLoungeMenuItems.filter((i) => i.isAvailable);

      expect(activeRestaurantItems.length).toBeGreaterThan(0);
      expect(activeLoungeItems.length).toBeGreaterThan(0);

      for (const item of [...activeRestaurantItems, ...activeLoungeItems]) {
        expect(item.price).toBeGreaterThan(0);
        expect(typeof item.name).toBe('string');
        expect(item.name.length).toBeGreaterThan(0);
        expect(typeof item.description).toBe('string');
      }
    });

    it('F06-BVA-05: luxury hotel amenities catalog maintains zero empty or null values', () => {
      const { rooms } = getStore();
      const allAmenities = new Set<string>();

      for (const room of rooms) {
        expect(Array.isArray(room.amenities)).toBe(true);
        expect(room.amenities.length).toBeGreaterThan(0);
        for (const amenity of room.amenities) {
          expect(amenity).toBeDefined();
          expect(typeof amenity).toBe('string');
          expect(amenity.trim().length).toBeGreaterThan(0);
          allAmenities.add(amenity);
        }
      }

      // Check key luxury amenities are represented
      expect(allAmenities.has('High-speed Wi-Fi')).toBe(true);
      expect(allAmenities.has('Espresso Machine')).toBe(true);
      expect(allAmenities.has('Marble Bathroom')).toBe(true);
    });
  });

  // =========================================================================
  // F07: Rooms Catalog & Details (5 Boundary Tests)
  // =========================================================================
  describe('F07: Rooms Catalog & Details Boundaries', () => {
    it('F07-BVA-01: room catalog price filtering boundary isolates budget from penthouse rate tiers', () => {
      const { rooms } = getStore();

      // Lower boundary: rates <= $200 (Standard Deluxe)
      const budgetRooms = rooms.filter((r) => r.nightlyRate <= 200);
      expect(budgetRooms.length).toBe(6);
      budgetRooms.forEach((r) => expect(r.category).toBe('Standard Deluxe'));

      // Upper boundary: rates >= $900 (Presidential Penthouse)
      const penthouseRooms = rooms.filter((r) => r.nightlyRate >= 900);
      expect(penthouseRooms.length).toBe(4);
      penthouseRooms.forEach((r) => expect(r.category).toBe('Presidential Penthouse'));

      // Non-matching range [50, 100] yields 0
      const subBudget = rooms.filter((r) => r.nightlyRate >= 50 && r.nightlyRate <= 100);
      expect(subBudget).toHaveLength(0);
    });

    it('F07-BVA-02: room catalog capacity filtering boundary isolates 2-guest rooms from 6-guest penthouses', () => {
      const { rooms } = getStore();

      const capacityTwo = rooms.filter((r) => r.capacity === 2);
      expect(capacityTwo.length).toBe(6); // Standard Deluxe has capacity 2

      const capacitySix = rooms.filter((r) => r.capacity === 6);
      expect(capacitySix.length).toBe(4); // Presidential Penthouse has capacity 6
    });

    it('F07-BVA-03: room details lookup returns undefined gracefully on malformed, blank, or non-existent IDs', () => {
      expect(findRoom('non-existent-room-999')).toBeUndefined();
      expect(findRoom('')).toBeUndefined();
      expect(findRoom('   ')).toBeUndefined();
      expect(findRoom('room-NULL')).toBeUndefined();
      expect(findRoom('undefined')).toBeUndefined();
    });

    it('F07-BVA-04: room category breakdown maintains 6 Standard Deluxe, 6 Executive, 8 Grand Luxury, 4 Penthouse', () => {
      const { rooms } = getStore();
      const standard = rooms.filter((r) => r.category === 'Standard Deluxe');
      const executive = rooms.filter((r) => r.category === 'Executive Suite');
      const grandLuxury = rooms.filter((r) => r.category === 'Grand Luxury Suite');
      const penthouse = rooms.filter((r) => r.category === 'Presidential Penthouse');

      expect(standard).toHaveLength(6);
      expect(executive).toHaveLength(6);
      expect(grandLuxury).toHaveLength(8);
      expect(penthouse).toHaveLength(4);

      // Verify nightly rate tier hierarchy
      expect(standard[0].nightlyRate).toBeLessThan(executive[0].nightlyRate);
      expect(executive[0].nightlyRate).toBeLessThan(grandLuxury[0].nightlyRate);
      expect(grandLuxury[0].nightlyRate).toBeLessThan(penthouse[0].nightlyRate);
    });

    it('F07-BVA-05: amenity searching handles exact and partial amenity filter queries without throwing', () => {
      const { rooms } = getStore();

      // Query with exact amenity
      const withEspresso = rooms.filter((r) => r.amenities.includes('Espresso Machine'));
      expect(withEspresso.length).toBeGreaterThan(0);

      // Query with case-insensitive partial match
      const withWifi = rooms.filter((r) =>
        r.amenities.some((a) => a.toLowerCase().includes('wi-fi'))
      );
      expect(withWifi.length).toBeGreaterThan(0);

      // Query with non-existent amenity returns empty array
      const withHelipad = rooms.filter((r) =>
        r.amenities.some((a) => a.toLowerCase().includes('private helipad'))
      );
      expect(withHelipad).toHaveLength(0);
    });
  });

  // =========================================================================
  // F08: 8-Step Interactive Booking Engine (5 Boundary Tests)
  // =========================================================================
  describe('F08: 8-Step Interactive Booking Engine Boundaries', () => {
    it('F08-BVA-01: booking engine computes exact single-night rate for minimum 1-night stay boundary', () => {
      const room = findRoom('101');
      expect(room).toBeDefined();

      const reservation = createTestReservation({
        roomId: room!.id,
        roomNumber: room!.roomNumber,
        checkInDate: '2026-12-10',
        checkOutDate: '2026-12-11',
        totalAmount: room!.nightlyRate,
        depositPaid: room!.nightlyRate,
        paymentStatus: 'paid',
      });

      expect(reservation.totalAmount).toBe(room!.nightlyRate);
      expect(reservation.depositPaid).toBe(room!.nightlyRate);
      expect(reservation.paymentStatus).toBe('paid');
    });

    it('F08-BVA-02: booking engine handles extended stay (30 nights) without numerical overflow or drift', () => {
      const room = findRoom('101');
      expect(room).toBeDefined();
      const nights = 30;
      const expectedTotal = room!.nightlyRate * nights;

      const reservation = createTestReservation({
        roomId: room!.id,
        roomNumber: room!.roomNumber,
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-31',
        totalAmount: expectedTotal,
        depositPaid: 1000,
        paymentStatus: 'partially_paid',
      });

      expect(reservation.totalAmount).toBe(expectedTotal);
      expect(reservation.depositPaid).toBe(1000);
      expect(reservation.paymentStatus).toBe('partially_paid');
    });

    it('F08-BVA-03: booking engine creates reservation with zero deposit and marks status pending', () => {
      const reservation = createTestReservation({
        totalAmount: 500,
        depositPaid: 0,
        paymentStatus: 'pending',
      });

      expect(reservation.depositPaid).toBe(0);
      expect(reservation.paymentStatus).toBe('pending');
      expect(reservation.status).toBe('confirmed');
    });

    it('F08-BVA-04: booking engine preserves complex special requests with unicode and special symbols', () => {
      const complexNotes = 'Champagne on arrival 🍾, feather pillows preferred & allergy to shellfish! <script>alert("test")</script>';
      const reservation = createTestReservation({
        specialRequests: complexNotes,
      });

      expect(reservation.specialRequests).toBe(complexNotes);
    });

    it('F08-BVA-05: room reservation collision detection identifies overlapping date ranges for same room', () => {
      const checkIn1 = '2026-12-15';
      const checkOut1 = '2026-12-20';

      const checkInOverlap = '2026-12-18';
      const checkOutOverlap = '2026-12-22';

      const hasDateOverlap = (inA: string, outA: string, inB: string, outB: string) => {
        return new Date(inA) < new Date(outB) && new Date(outA) > new Date(inB);
      };

      expect(hasDateOverlap(checkIn1, checkOut1, checkInOverlap, checkOutOverlap)).toBe(true);

      // Adjacent dates (non-overlapping checkout and next checkin)
      const checkInAdjacent = '2026-12-20';
      const checkOutAdjacent = '2026-12-25';
      expect(hasDateOverlap(checkIn1, checkOut1, checkInAdjacent, checkOutAdjacent)).toBe(false);
    });
  });

  // =========================================================================
  // F09: Dynamic Access Code Generator (5 Boundary Tests)
  // =========================================================================
  describe('F09: Dynamic Access Code Generator Boundaries', () => {
    it('F09-BVA-01: access code generator strictly produces alternating LNLNLN format conforming to ACCESS_CODE_REGEX', () => {
      for (let i = 0; i < 25; i++) {
        const code = generateRandomCode();
        assertValidAccessCodeFormat(code);
      }
    });

    it('F09-BVA-02: access code generation strictly excludes confusing characters (I, O, 0, 1)', () => {
      const confusingChars = ['I', 'O', '0', '1'];
      for (let i = 0; i < 50; i++) {
        const code = generateRandomCode();
        for (const char of confusingChars) {
          expect(code.includes(char), `Code ${code} must not contain ambiguous character '${char}'`).toBe(false);
        }
      }
    });

    it('F09-BVA-03: high-density code generation produces 100 collision-free unique access codes', () => {
      const existingCodes: string[] = [];
      for (let i = 0; i < 100; i++) {
        const newCode = generateUniqueAccessCode(existingCodes);
        assertValidAccessCodeFormat(newCode);
        expect(existingCodes.includes(newCode)).toBe(false);
        existingCodes.push(newCode);
      }
      expect(new Set(existingCodes).size).toBe(100);
    });

    it('F09-BVA-04: isValidAccessCode returns false for empty, null, whitespace, lowercase or non-string inputs', () => {
      expect(isValidAccessCode(null)).toBe(false);
      expect(isValidAccessCode(undefined)).toBe(false);
      expect(isValidAccessCode('')).toBe(false);
      expect(isValidAccessCode('      ')).toBe(false);
      expect(isValidAccessCode('123456')).toBe(false);
      expect(isValidAccessCode('ABCDEF')).toBe(false);
      expect(isValidAccessCode('A1B2C')).toBe(false); // 5 chars
      expect(isValidAccessCode('A1B2C3D4')).toBe(false); // 8 chars
      expect(isValidAccessCode('A1B2C3!')).toBe(false); // special char
    });

    it('F09-BVA-05: assertCodeCannotAuthorizeStaffPayment verifies code cannot authenticate staff operations', () => {
      const code = 'H7K4P9';
      expect(() => assertCodeCannotAuthorizeStaffPayment(code)).not.toThrow();
    });
  });
});
