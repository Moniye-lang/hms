/**
 * Tier 4 - Scenario 10: Midnight Portal Pay & Morning Checkout
 * Path: tests/e2e/tier4/scenario_10_midnight_portal_morning_checkout.test.ts
 *
 * Description from TEST_INFRA.md:
 * Guest pays $150 in-app via mobile portal at midnight ->
 * Front desk checkout modal next morning reflects exact remaining balance ->
 * Final card payment completes checkout.
 * Features: F14, F22, F25, F26
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetTestStore,
  getStore,
  findRoom,
  findStay,
  findFolio,
  placeRestaurantOrder,
  advanceOrderStatus,
  checkOutTestGuest,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertFolioSettled,
  assertPaymentRecorded,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';

describe('Tier 4 - Scenario 10: Midnight Portal Pay & Morning Checkout', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should process midnight in-portal payment of $150, update front desk checkout balance, and complete checkout', () => {
    const store = getStore();

    // 1. Initial State: Guest checks into Room 104
    const room104 = findRoom('104');
    expect(room104).toBeDefined();
    store.updateRoomStatus(room104!.id, 'AVAILABLE', 'CLEAN');

    const reservation = store.createReservation({
      reference: 'RES-MIDNIGHT-104',
      guestId: 'guest-midnight-01',
      guestName: 'Cassandra Sterling',
      guestEmail: 'cassandra.s@designgroup.com',
      guestPhone: '+1 (555) 888-2345',
      roomId: room104!.id,
      roomNumber: '104',
      roomCategory: 'Standard Deluxe',
      checkInDate: '2026-11-25',
      checkOutDate: '2026-11-26', // 1 night
      numberOfGuests: 1,
      totalAmount: 185,
      depositPaid: 0,
      paymentStatus: 'pending',
      status: 'confirmed',
      bookingSource: 'direct_web',
    });

    const { stay, accessCode } = store.checkInGuest(reservation.id, room104!.id);
    expect(stay.roomNumber).toBe('104');
    assertValidAccessCodeFormat(accessCode);
    assertCodeLifecycle(stay.id, 'ACTIVE');

    // Guest charges dinner to room ($64 Filet Mignon + 10% tax = $70.40)
    const dinnerOrder = placeRestaurantOrder(
      stay,
      [{ menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64 }],
      'charged_to_room'
    );
    advanceOrderStatus(dinnerOrder.id, 'restaurant', 'delivered');

    // Calculate total folio charges before midnight
    // Accommodation: ₦68,000, Tax (8%): ₦5,440, Dining: ₦70.40
    // Total charges: 68,000 + 5,440 + 70.40 = 73,510.40
    const preMidnightSummary = assertFolioBalanceInvariant(stay.id);
    expect(preMidnightSummary.accommodationCharges).toBe(68000);
    expect(preMidnightSummary.taxes).toBe(5440);
    expect(preMidnightSummary.diningCharges).toBe(70.4);
    expect(preMidnightSummary.outstandingBalance).toBe(73510.4);

    // 2. Midnight Mobile Guest Portal Interaction:
    // Guest logs in to the mobile self-service guest portal at 00:00
    store.setRole('guest');

    // Guest views folio balance and pays ₦150.00 via online card simulation
    const portalPaymentAmount = 150.0;
    const paymentTx = store.postLedgerTransaction(stay.id, {
      stayId: stay.id,
      folioId: stay.folioId,
      department: 'front_desk',
      description: 'In-Portal Guest Self-Service Payment via Apple Pay',
      amount: portalPaymentAmount,
      transactionType: 'payment',
      paymentMethod: 'online',
      paymentStatus: 'paid',
      referenceId: 'PAY-ONLINE-MIDNIGHT-01',
    });

    expect(paymentTx.id).toBeDefined();

    // Verify folio immediately reflects the ₦150 credit
    const postMidnightSummary = assertFolioBalanceInvariant(stay.id);
    expect(postMidnightSummary.totalPayments).toBe(150.0);
    // Remaining balance: 73,510.40 - 150.00 = 73,360.40
    const expectedRemaining = 73360.4;
    expect(postMidnightSummary.outstandingBalance).toBe(expectedRemaining);

    // 3. Morning Front Desk Checkout Interaction:
    // Next morning at 09:00, receptionist opens checkout modal
    store.setRole('receptionist');

    const frontDeskFolioSummary = store.getFolioSummary(stay.id);
    expect(frontDeskFolioSummary.outstandingBalance).toBe(expectedRemaining);
    expect(frontDeskFolioSummary.totalPayments).toBe(150.0);

    // 4. Guest completes express checkout by settling remaining balance ($120.20) via card
    const checkoutResult = checkOutTestGuest(stay.id, 'credit_card');

    expect(checkoutResult.receiptId).toBeDefined();
    expect(checkoutResult.folio.status).toBe('closed');

    // 5. Verify Invariants Post-Checkout:
    // Folio settled with zero remaining balance
    assertFolioSettled(stay.id);
    assertPaymentRecorded(stay.id, expectedRemaining, 'credit_card');
    assertPaymentRecorded(stay.id, portalPaymentAmount, 'online');

    // Access code expired
    assertCodeLifecycle(stay.id, 'EXPIRED');

    // Room released to AVAILABLE and DIRTY
    const finalRoom = findRoom('104');
    expect(finalRoom?.occupancyStatus).toBe('AVAILABLE');
    expect(finalRoom?.housekeepingStatus).toBe('DIRTY');
  });
});
