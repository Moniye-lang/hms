/**
 * Tier 4 - Scenario 02: Walk-In Guest Full Lifecycle
 * Path: tests/e2e/tier4/scenario_02_walkin_guest_lifecycle.test.ts
 *
 * Description from TEST_INFRA.md:
 * Unscheduled guest arrives -> Walk-in creator assigns Executive Suite 204 ->
 * Instant stay activation & code generation -> Lunch at restaurant charged to room ->
 * Express checkout next morning with cash/card -> Folio closed, room to DIRTY.
 * Features: F9-F14, F17, F26, F27
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  findFolio,
  findOrder,
  placeRestaurantOrder,
  advanceOrderStatus,
  checkOutTestGuest,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertNoDoubleCounting,
  assertFolioSettled,
  assertPaymentRecorded,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';

describe('Tier 4 - Scenario 02: Walk-In Guest Full Lifecycle', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should successfully execute the complete unscheduled walk-in guest lifecycle', () => {
    const store = getStore();

    // 1. Unscheduled guest arrives at front desk
    // Ensure room 204 is AVAILABLE and ready
    const room204 = findRoom('204');
    expect(room204, 'Room 204 must exist in room catalog').toBeDefined();
    store.updateRoomStatus(room204!.id, 'AVAILABLE', 'CLEAN');

    const guestProfile = {
      guestId: 'guest-walkin-001',
      guestName: 'Marcus Brody',
      guestEmail: 'marcus.brody@example.com',
      guestPhone: '+1 (555) 489-3321',
      roomNumber: '204',
      roomId: room204!.id,
    };

    // 2. Front Desk Receptionist creates a walk-in reservation
    store.setRole('receptionist');
    const walkInReservation = store.createReservation({
      reference: 'RES-WALKIN-204',
      guestId: guestProfile.guestId,
      guestName: guestProfile.guestName,
      guestEmail: guestProfile.guestEmail,
      guestPhone: guestProfile.guestPhone,
      roomId: guestProfile.roomId,
      roomNumber: guestProfile.roomNumber,
      roomCategory: 'Executive Suite',
      checkInDate: '2026-11-20',
      checkOutDate: '2026-11-21',
      numberOfGuests: 1,
      totalAmount: 340,
      depositPaid: 0,
      paymentStatus: 'pending',
      status: 'confirmed',
      bookingSource: 'front_desk_walkin',
    });

    expect(walkInReservation.bookingSource).toBe('front_desk_walkin');
    expect(walkInReservation.status).toBe('confirmed');

    // 3. Instant stay check-in activation & dynamic access code issuance
    const { stay, accessCode } = store.checkInGuest(walkInReservation.id, guestProfile.roomId);

    expect(stay.status).toBe('active');
    expect(stay.guestName).toBe('Marcus Brody');
    expect(stay.roomNumber).toBe('204');
    assertValidAccessCodeFormat(accessCode);
    assertCodeLifecycle(stay.id, 'ACTIVE');

    // Room status transitions to OCCUPIED
    const roomAfterCheckIn = findRoom('204');
    expect(roomAfterCheckIn?.occupancyStatus).toBe('OCCUPIED');

    const nightlyRate = room204!.nightlyRate;
    const roomTax = Math.round(nightlyRate * 0.08 * 100) / 100;
    const initialStayTotal = nightlyRate + roomTax;

    // Folio initialized with 1 night accommodation charge + 8% tax
    const initialSummary = assertFolioBalanceInvariant(stay.id);
    expect(initialSummary.accommodationCharges).toBe(nightlyRate);
    expect(initialSummary.taxes).toBe(roomTax);
    expect(initialSummary.outstandingBalance).toBe(initialStayTotal);

    // 4. Guest dines at the restaurant for lunch and charges bill to room
    const lunchItems = [
      { menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64 },
      { menuItemId: 'rest-017', name: 'Freshly Pressed Valencia Orange Juice', quantity: 1, unitPrice: 12 },
    ];
    const lunchOrder = placeRestaurantOrder(stay, lunchItems, 'charged_to_room');

    expect(lunchOrder.department).toBe('restaurant');
    expect(lunchOrder.paymentMethod).toBe('charged_to_room');
    expect(lunchOrder.total).toBe(83.6); // 76 subtotal + 7.60 tax (10%)

    // Kitchen processes lunch order via KDS to delivered
    advanceOrderStatus(lunchOrder.id, 'restaurant', 'delivered');
    const completedLunch = findOrder(lunchOrder.id, 'restaurant');
    expect(completedLunch?.status).toBe('delivered');
    expect(completedLunch?.isInventoryDeducted).toBe(true);

    // Invariant: folio reflects room charge with zero double counting
    assertNoDoubleCounting(stay.id, lunchOrder.id, 'charged_to_room');
    const midSummary = assertFolioBalanceInvariant(stay.id);
    expect(midSummary.diningCharges).toBe(lunchOrder.total);
    const expectedMidBalance = Math.round((initialStayTotal + lunchOrder.total) * 100) / 100;
    expect(midSummary.outstandingBalance).toBe(expectedMidBalance);

    // 5. Express checkout next morning with credit card payment
    const checkoutResult = checkOutTestGuest(stay.id, 'credit_card');

    expect(checkoutResult.receiptId).toBeDefined();
    expect(checkoutResult.folio.status).toBe('closed');
    assertFolioSettled(stay.id);
    assertPaymentRecorded(stay.id, expectedMidBalance, 'credit_card');

    // 6. Access code is expired and room is released to DIRTY
    const completedStay = findStay(stay.id);
    expect(completedStay?.status).toBe('completed');
    assertCodeLifecycle(stay.id, 'EXPIRED');

    const roomAfterCheckout = findRoom('204');
    expect(roomAfterCheckout?.occupancyStatus).toBe('AVAILABLE');
    expect(roomAfterCheckout?.housekeepingStatus).toBe('DIRTY');

    // 7. Verify audit log trail captured complete walk-in lifecycle
    const { auditLogs } = getStore();
    const walkInAudit = auditLogs.find((a) => a.action === 'RESERVATION_CREATED' && a.details.includes('RES-WALKIN-204'));
    const checkinAudit = auditLogs.find((a) => a.action === 'CHECKIN_COMPLETED' && a.details.includes('Marcus Brody'));
    const checkoutAudit = auditLogs.find((a) => a.action === 'CHECKOUT_COMPLETED' && a.details.includes('Marcus Brody'));

    expect(walkInAudit, 'Walk-in reservation creation audit must exist').toBeDefined();
    expect(checkinAudit, 'Checkin audit must exist').toBeDefined();
    expect(checkoutAudit, 'Checkout audit must exist').toBeDefined();
  });
});
