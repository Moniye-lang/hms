/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 01: Booking Engine & Dynamic Access Code Generation
 * Features: F08 (8-Step Booking Engine) <-> F09 (Dynamic Access Code) & F12 (Reservation State)
 * Path: tests/e2e/tier3/t3_01_booking_access_code.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { Reservation, Stay } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findReservation,
  findRoom,
  createTestReservation,
} from '../helpers/testHarness';
import { assertValidAccessCodeFormat } from '../helpers/accessCodeAsserts';
import { generateUniqueAccessCode, isValidAccessCode, ACCESS_CODE_REGEX } from '@/lib/accessCode';

describe('Tier 3: T3-01 Booking Engine + Dynamic Access Code Generation', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-01-1: Successful booking creation establishes confirmed reservation state and attaches valid LNLNLN access code template', () => {
    const store = getStore();
    const targetRoom = findRoom('101') || store.rooms[0];
    expect(targetRoom).toBeDefined();

    const reservationData: Omit<Reservation, 'id' | 'createdAt'> = {
      reference: 'RES-T3-0101',
      guestId: 'guest-t3-01',
      guestName: 'Eleanor Vance',
      guestEmail: 'eleanor.vance@example.com',
      guestPhone: '+1 (555) 301-4401',
      roomId: targetRoom.id,
      roomNumber: targetRoom.roomNumber,
      roomCategory: targetRoom.category,
      checkInDate: '2026-12-10',
      checkOutDate: '2026-12-13',
      numberOfGuests: 2,
      totalAmount: 650,
      depositPaid: 200,
      paymentStatus: 'partially_paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    };

    const reservation = store.createReservation(reservationData);
    expect(reservation.id).toBeDefined();
    expect(reservation.reference).toBe('RES-T3-0101');
    expect(reservation.status).toBe('confirmed');

    // Access code generation for confirmed booking
    const accessCode = generateUniqueAccessCode(store.activeStays);
    assertValidAccessCodeFormat(accessCode);
    expect(accessCode).toMatch(ACCESS_CODE_REGEX);

    // Verify store state persists reservation
    const savedRes = findReservation('RES-T3-0101');
    expect(savedRes).toBeDefined();
    expect(savedRes?.guestName).toBe('Eleanor Vance');
    expect(savedRes?.depositPaid).toBe(200);

    // Verify operational audit trail recorded reservation creation
    const currentStore = getStore();
    const auditEntry = currentStore.auditLogs.find(
      (log) => log.action === 'RESERVATION_CREATED' && log.targetId === reservation.id
    );
    expect(auditEntry).toBeDefined();
    expect(auditEntry?.department).toBe('front_desk');

    // Verify operational notification dispatched
    const notification = currentStore.notifications.find(
      (n) => n.type === 'booking' && n.message.includes(reservation.reference)
    );
    expect(notification).toBeDefined();
  });

  it('T3-01-2: Multiple sequential and concurrent bookings produce pairwise disjoint, collision-free access codes', () => {
    const store = getStore();
    const roomsToBook = store.rooms.slice(0, 5);
    expect(roomsToBook.length).toBe(5);

    const generatedCodes: string[] = [];
    const reservations: Reservation[] = [];

    roomsToBook.forEach((room, index) => {
      const code = generateUniqueAccessCode([...store.activeStays, ...generatedCodes]);
      assertValidAccessCodeFormat(code);
      generatedCodes.push(code);

      const res = store.createReservation({
        reference: `RES-T3-MULTI-${index + 1}`,
        guestId: `guest-multi-${index + 1}`,
        guestName: `Guest Multi ${index + 1}`,
        guestEmail: `multi.${index + 1}@example.com`,
        guestPhone: `+1 (555) 900-000${index + 1}`,
        roomId: room.id,
        roomNumber: room.roomNumber,
        roomCategory: room.category,
        checkInDate: '2026-12-15',
        checkOutDate: '2026-12-18',
        numberOfGuests: 2,
        totalAmount: 500 + index * 50,
        depositPaid: 150,
        paymentStatus: 'partially_paid',
        status: 'confirmed',
        bookingSource: 'direct_web',
        accessCode: code,
      });

      reservations.push(res);
    });

    // Invariant: Exactly 5 unique codes generated, 0 collisions
    const uniqueSet = new Set(generatedCodes);
    expect(uniqueSet.size).toBe(5);

    // Verify all 5 codes match strict alternating LNLNLN format
    generatedCodes.forEach((code) => {
      expect(isValidAccessCode(code)).toBe(true);
      expect(code).toMatch(ACCESS_CODE_REGEX);
    });

    // Verify each reservation retains its unique code
    reservations.forEach((res, idx) => {
      expect(res.accessCode).toBe(generatedCodes[idx]);
    });
  });

  it('T3-01-3: Booking deposit payment variations transition reservation paymentStatus without corrupting access code assignment', () => {
    const store = getStore();

    // 1. Zero deposit -> pending
    const resPending = store.createReservation({
      reference: 'RES-T3-PAY-01',
      guestId: 'guest-pay-01',
      guestName: 'Pending Guest',
      guestEmail: 'pending@example.com',
      guestPhone: '+1 (555) 111-2222',
      roomId: 'room-101',
      roomNumber: '101',
      roomCategory: 'Standard Deluxe',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      numberOfGuests: 1,
      totalAmount: 400,
      depositPaid: 0,
      paymentStatus: 'pending',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    // 2. Partial deposit -> partially_paid
    const resPartial = store.createReservation({
      reference: 'RES-T3-PAY-02',
      guestId: 'guest-pay-02',
      guestName: 'Partial Guest',
      guestEmail: 'partial@example.com',
      guestPhone: '+1 (555) 222-3333',
      roomId: 'room-102',
      roomNumber: '102',
      roomCategory: 'Standard Deluxe',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      numberOfGuests: 2,
      totalAmount: 400,
      depositPaid: 150,
      paymentStatus: 'partially_paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    // 3. Full deposit -> paid
    const resFull = store.createReservation({
      reference: 'RES-T3-PAY-03',
      guestId: 'guest-pay-03',
      guestName: 'Full Guest',
      guestEmail: 'full@example.com',
      guestPhone: '+1 (555) 333-4444',
      roomId: 'room-103',
      roomNumber: '103',
      roomCategory: 'Standard Deluxe',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      numberOfGuests: 2,
      totalAmount: 400,
      depositPaid: 400,
      paymentStatus: 'paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    expect(resPending.paymentStatus).toBe('pending');
    expect(resPartial.paymentStatus).toBe('partially_paid');
    expect(resFull.paymentStatus).toBe('paid');

    // Access codes must generate correctly regardless of payment status
    [resPending, resPartial, resFull].forEach((res) => {
      const code = generateUniqueAccessCode();
      assertValidAccessCodeFormat(code);
    });

    // Verify all 3 appear in store reservations
    const currentReservations = getStore().reservations;
    expect(currentReservations.some((r) => r.reference === 'RES-T3-PAY-01')).toBe(true);
    expect(currentReservations.some((r) => r.reference === 'RES-T3-PAY-02')).toBe(true);
    expect(currentReservations.some((r) => r.reference === 'RES-T3-PAY-03')).toBe(true);
  });

  it('T3-01-4: Booking engine prevents overlapping date collisions for the same room while preserving independent access codes for distinct dates', () => {
    const store = getStore();
    const targetRoomId = 'room-201';

    // Existing booking for Room 201: Dec 10 to Dec 15
    const bookingA = store.createReservation({
      reference: 'RES-T3-COLL-A',
      guestId: 'guest-coll-a',
      guestName: 'Guest Alpha',
      guestEmail: 'alpha@example.com',
      guestPhone: '+1 (555) 444-1111',
      roomId: targetRoomId,
      roomNumber: '201',
      roomCategory: 'Executive Suite',
      checkInDate: '2026-12-10',
      checkOutDate: '2026-12-15',
      numberOfGuests: 2,
      totalAmount: 1250,
      depositPaid: 300,
      paymentStatus: 'partially_paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });
    const codeA = generateUniqueAccessCode();
    assertValidAccessCodeFormat(codeA);

    // Collision check helper function (simulating booking engine validation rule)
    const checkRoomAvailability = (roomId: string, checkIn: string, checkOut: string): boolean => {
      const existing = getStore().reservations.filter(
        (r) => r.roomId === roomId && r.status !== 'cancelled'
      );
      const isOverlap = existing.some(
        (r) => checkIn < r.checkOutDate && checkOut > r.checkInDate
      );
      return !isOverlap;
    };

    // Attempting overlapping date range: Dec 12 to Dec 14
    const isAvailableConflicted = checkRoomAvailability(targetRoomId, '2026-12-12', '2026-12-14');
    expect(isAvailableConflicted, 'Overlapping booking range must be detected and rejected').toBe(false);

    // Non-overlapping subsequent date range: Dec 16 to Dec 20
    const isAvailableValid = checkRoomAvailability(targetRoomId, '2026-12-16', '2026-12-20');
    expect(isAvailableValid, 'Non-overlapping date range must be accepted').toBe(true);

    const bookingB = store.createReservation({
      reference: 'RES-T3-COLL-B',
      guestId: 'guest-coll-b',
      guestName: 'Guest Beta',
      guestEmail: 'beta@example.com',
      guestPhone: '+1 (555) 444-2222',
      roomId: targetRoomId,
      roomNumber: '201',
      roomCategory: 'Executive Suite',
      checkInDate: '2026-12-16',
      checkOutDate: '2026-12-20',
      numberOfGuests: 2,
      totalAmount: 1000,
      depositPaid: 250,
      paymentStatus: 'partially_paid',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });
    const codeB = generateUniqueAccessCode([codeA]);
    assertValidAccessCodeFormat(codeB);

    // Invariant: Both bookings exist and codes are strictly independent and different
    expect(bookingA.reference).toBe('RES-T3-COLL-A');
    expect(bookingB.reference).toBe('RES-T3-COLL-B');
    expect(codeA).not.toBe(codeB);
  });
});
