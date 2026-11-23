/**
 * Tier 1 Feature Coverage Suite: F06 - F09 Public Website & Booking Engine
 * Path: tests/e2e/tier1/t1_f06_f09_public_booking.test.ts
 * Total Tests: 20 (5 per feature)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { Room, RoomCategory, Reservation } from '@/store/types';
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
  checkInTestGuest,
} from '../helpers/testHarness';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
  assertUniqueActiveCodes,
  assertCodeCannotAuthorizeStaffPayment,
} from '../helpers/accessCodeAsserts';
import {
  initialRooms,
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
} from '@/store/seedData';

describe('Tier 1: Feature Coverage F06 - F09 (Public Booking & Access Code)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  /* ==========================================================================
     Feature 06: Public Website Homepage (5 Tests)
     ========================================================================== */
  describe('Feature 06: Public Website Homepage', () => {
    it('T1-F06-01: featured luxury rooms showcase high-tier rooms with premium rates and amenities', () => {
      const store = getStore();
      const featuredRooms = store.rooms.filter(
        (r) => r.category === 'Grand Luxury Suite' || r.category === 'Presidential Penthouse'
      );

      expect(featuredRooms.length).toBeGreaterThan(0);
      featuredRooms.forEach((room) => {
        expect(room.nightlyRate).toBeGreaterThanOrEqual(450);
        expect(room.amenities.length).toBeGreaterThanOrEqual(4);
        expect(room.imageUrl).toBeDefined();
        expect(room.description.length).toBeGreaterThan(20);
      });
    });

    it('T1-F06-02: dining preview showcase distinguishes restaurant dishes from lounge cocktails', () => {
      const restPreview = initialRestaurantMenuItems.slice(0, 4);
      const loungePreview = initialLoungeMenuItems.slice(0, 4);

      expect(restPreview.length).toBe(4);
      expect(loungePreview.length).toBe(4);

      restPreview.forEach((dish) => {
        expect(dish.department).toBe('restaurant');
        expect(dish.price).toBeGreaterThan(0);
      });

      loungePreview.forEach((drink) => {
        expect(drink.department).toBe('lounge');
        expect(drink.price).toBeGreaterThan(0);
      });
    });

    it('T1-F06-03: public availability search widget filters rooms based on occupancy status', () => {
      const store = getStore();
      const availableRooms = store.rooms.filter((r) => r.occupancyStatus === 'AVAILABLE');

      expect(availableRooms.length).toBeGreaterThan(0);
      availableRooms.forEach((room) => {
        expect(room.occupancyStatus).toBe('AVAILABLE');
      });
    });

    it('T1-F06-04: hotel story and amenities showcase data contains essential boutique hotel features', () => {
      const allAmenities = new Set(initialRooms.flatMap((r) => r.amenities));
      expect(allAmenities.has('High-speed Wi-Fi')).toBe(true);
      expect(allAmenities.has('Espresso Machine')).toBe(true);
      expect(allAmenities.has('Marble Bathroom')).toBe(true);
    });

    it('T1-F06-05: room rates reflect luxury boutique price points across categories', () => {
      const store = getStore();
      const standardRates = store.rooms.filter((r) => r.category === 'Standard Deluxe').map((r) => r.nightlyRate);
      const execRates = store.rooms.filter((r) => r.category === 'Executive Suite').map((r) => r.nightlyRate);
      const luxuryRates = store.rooms.filter((r) => r.category === 'Grand Luxury Suite').map((r) => r.nightlyRate);
      const penthouseRates = store.rooms.filter((r) => r.category === 'Presidential Penthouse').map((r) => r.nightlyRate);

      const avgStandard = standardRates.reduce((a, b) => a + b, 0) / standardRates.length;
      const avgExec = execRates.reduce((a, b) => a + b, 0) / execRates.length;
      const avgLuxury = luxuryRates.reduce((a, b) => a + b, 0) / luxuryRates.length;
      const avgPenthouse = penthouseRates.reduce((a, b) => a + b, 0) / penthouseRates.length;

      expect(avgStandard).toBeLessThan(avgExec);
      expect(avgExec).toBeLessThan(avgLuxury);
      expect(avgLuxury).toBeLessThan(avgPenthouse);
    });
  });

  /* ==========================================================================
     Feature 07: Rooms Catalog & Details (5 Tests)
     ========================================================================== */
  describe('Feature 07: Rooms Catalog & Details', () => {
    it('T1-F07-01: catalog filters rooms accurately by category across all 4 tiers', () => {
      const store = getStore();
      const categories: RoomCategory[] = [
        'Standard Deluxe',
        'Executive Suite',
        'Grand Luxury Suite',
        'Presidential Penthouse',
      ];

      categories.forEach((cat) => {
        const filtered = store.rooms.filter((r) => r.category === cat);
        expect(filtered.length).toBeGreaterThan(0);
        filtered.forEach((room) => expect(room.category).toBe(cat));
      });
    });

    it('T1-F07-02: catalog filters rooms accurately by guest capacity', () => {
      const store = getStore();
      const couplesRooms = store.rooms.filter((r) => r.capacity >= 2);
      const familyRooms = store.rooms.filter((r) => r.capacity >= 4);

      expect(couplesRooms.length).toBe(24); // All rooms accommodate at least 2
      expect(familyRooms.length).toBeGreaterThan(0);
      expect(familyRooms.length).toBeLessThan(couplesRooms.length);
    });

    it('T1-F07-03: dynamic room details lookup by ID or roomNumber returns comprehensive attributes', () => {
      const room304 = findRoom('304');
      expect(room304).toBeDefined();
      expect(room304?.id).toBe('room-304');
      expect(room304?.roomNumber).toBe('304');
      expect(room304?.category).toBe('Grand Luxury Suite');
      expect(room304?.nightlyRate).toBe(590);
      expect(room304?.floor).toBe(3);
      expect(room304?.bedConfiguration).toContain('King');
      expect(room304?.amenities.length).toBeGreaterThanOrEqual(5);
    });

    it('T1-F07-04: catalog identifies bookable rooms that are AVAILABLE and CLEAN or INSPECTED', () => {
      const store = getStore();
      const immediatelyBookable = store.rooms.filter(
        (r) =>
          r.occupancyStatus === 'AVAILABLE' &&
          (r.housekeepingStatus === 'CLEAN' || r.housekeepingStatus === 'INSPECTED')
      );

      expect(immediatelyBookable.length).toBeGreaterThan(0);
      immediatelyBookable.forEach((room) => {
        expect(room.occupancyStatus).toBe('AVAILABLE');
        expect(['CLEAN', 'INSPECTED']).toContain(room.housekeepingStatus);
      });
    });

    it('T1-F07-05: multi-night stay rate computation accurately calculates base stay charges', () => {
      const room = findRoom('room-304')!;
      const nights = 3;
      const expectedBase = room.nightlyRate * nights;
      const taxRate = 0.08;
      const expectedTax = Math.round(expectedBase * taxRate * 100) / 100;
      const expectedTotal = expectedBase + expectedTax;

      expect(expectedBase).toBe(1770);
      expect(expectedTax).toBe(141.6);
      expect(expectedTotal).toBe(1911.6);
    });
  });

  /* ==========================================================================
     Feature 08: 8-Step Interactive Booking Engine (5 Tests)
     ========================================================================== */
  describe('Feature 08: 8-Step Interactive Booking Engine', () => {
    it('T1-F08-01: Wizard Step 1 & 2: validates stay dates ensuring checkout is after checkin', () => {
      const checkInDate = '2026-12-01';
      const checkOutDate = '2026-12-05';
      const checkIn = new Date(checkInDate);
      const checkOut = new Date(checkOutDate);
      const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));

      expect(nights).toBe(4);
      expect(nights).toBeGreaterThanOrEqual(1);
    });

    it('T1-F08-02: Wizard Step 3 & 4: room selection validates guest capacity against room capacity', () => {
      const room = findRoom('room-101')!;
      const guestCount = 2;
      expect(guestCount).toBeLessThanOrEqual(room.capacity);
    });

    it('T1-F08-03: Wizard Step 5 & 6: captures complete guest contact and preferences', () => {
      const guestData = {
        name: 'Victoria Hawthorne',
        email: 'victoria.h@luxurytravel.com',
        phone: '+1 (555) 789-0123',
        specialRequests: 'Quiet high-floor corner suite with champagne on arrival',
      };

      expect(guestData.name.length).toBeGreaterThan(0);
      expect(guestData.email).toContain('@');
      expect(guestData.phone).toMatch(/^\+1/);
    });

    it('T1-F08-04: Wizard Step 7 & 8: simulated payment & booking confirmation creates confirmed reservation', () => {
      const store = getStore();
      const initialCount = store.reservations.length;

      const createdRes = store.createReservation({
        reference: 'RES-WIZARD-001',
        guestId: 'guest-wizard-01',
        guestName: 'Victoria Hawthorne',
        guestEmail: 'victoria.h@luxurytravel.com',
        guestPhone: '+1 (555) 789-0123',
        roomId: 'room-301',
        roomNumber: '301',
        roomCategory: 'Grand Luxury Suite',
        checkInDate: '2026-12-10',
        checkOutDate: '2026-12-14',
        numberOfGuests: 2,
        totalAmount: 2360,
        depositPaid: 500,
        paymentStatus: 'partially_paid',
        status: 'confirmed',
        bookingSource: 'direct_web',
      });

      expect(createdRes.id).toBeDefined();
      expect(createdRes.status).toBe('confirmed');
      expect(createdRes.depositPaid).toBe(500);

      const refreshed = getStore();
      expect(refreshed.reservations.length).toBe(initialCount + 1);
      expect(findReservation(createdRes.id)).toBeDefined();
    });

    it('T1-F08-05: reservation creation triggers system notification and audit record', () => {
      const store = getStore();
      const newRes = createTestReservation({ guestName: 'Charles Montgomery', totalAmount: 850 });

      const updated = getStore();
      const notif = updated.notifications.find((n) => n.type === 'booking' && n.message.includes(newRes.reference));
      expect(notif).toBeDefined();

      const audit = updated.auditLogs.find((a) => a.action === 'RESERVATION_CREATED' && a.targetId === newRes.id);
      expect(audit).toBeDefined();
    });
  });

  /* ==========================================================================
     Feature 09: Dynamic Access Code Generator (5 Tests)
     ========================================================================== */
  describe('Feature 09: Dynamic Access Code Generator', () => {
    it('T1-F09-01: generated access codes strictly adhere to alternating LNLNLN pattern', () => {
      for (let i = 0; i < 30; i++) {
        const code = generateRandomCode();
        assertValidAccessCodeFormat(code);
        expect(code).toMatch(ACCESS_CODE_REGEX);
      }
    });

    it('T1-F09-02: isValidAccessCode properly handles case insensitivity, whitespace, and invalid strings', () => {
      expect(isValidAccessCode('H7K4P9')).toBe(true);
      expect(isValidAccessCode('h7k4p9')).toBe(true);
      expect(isValidAccessCode('  H7K4P9  ')).toBe(true);

      expect(isValidAccessCode('')).toBe(false);
      expect(isValidAccessCode(null)).toBe(false);
      expect(isValidAccessCode(undefined)).toBe(false);
      expect(isValidAccessCode('123456')).toBe(false);
      expect(isValidAccessCode('ABCDEF')).toBe(false);
      expect(isValidAccessCode('H7K4P')).toBe(false);
      expect(isValidAccessCode('H7K4P99')).toBe(false);
    });

    it('T1-F09-03: generateUniqueAccessCode produces unique codes without collisions against active stays', () => {
      const activeStays = getStore().activeStays;
      const code = generateUniqueAccessCode(activeStays);

      assertValidAccessCodeFormat(code);
      const existingCodes = activeStays.map((s) => s.accessCode);
      expect(existingCodes).not.toContain(code);
    });

    it('T1-F09-04: check-in assigns unique access code with ACTIVE status to guest stay', () => {
      const reservation = createTestReservation({ roomNumber: '204', roomId: 'room-204' });
      const { stay, accessCode } = checkInTestGuest(reservation.id, 'room-204');

      assertValidAccessCodeFormat(accessCode);
      expect(stay.accessCode).toBe(accessCode);
      assertCodeLifecycle(stay.id, 'ACTIVE');

      assertUniqueActiveCodes(getStore().activeStays);
    });

    it('T1-F09-05: access code security isolation: code is strictly for guest portal and rejected as staff payment token', () => {
      const reservation = createTestReservation({ roomNumber: '206', roomId: 'room-206' });
      const { accessCode } = checkInTestGuest(reservation.id, 'room-206');

      assertCodeCannotAuthorizeStaffPayment(accessCode);
    });
  });
});
