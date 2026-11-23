/**
 * Tier 4 - Scenario 01: Canonical 15-Step Guest Journey (Alexander Vance, Room 304)
 * Path: tests/e2e/tier4/scenario_01_canonical_15step_journey.test.ts
 *
 * Verbatim implementation of ORIGINAL_REQUEST.md §16 & TEST_INFRA.md Tier 4 Scenario 1:
 * 1. Guest registers / profile verified.
 * 2. Guest books Room 304.
 * 3. Guest completes simulated payment.
 * 4. Guest receives generated access code.
 * 5. Guest checks in at front desk.
 * 6. Guest places restaurant order.
 * 7. Guest places lounge order.
 * 8. Both orders appear in guest account/folio.
 * 9. Staff processes orders via KDS Kanban to Delivered.
 * 10. Guest makes partial payment.
 * 11. Reception inspects consolidated bill.
 * 12. Guest checks out.
 * 13. Final statement & receipt generated.
 * 14. Access code expires.
 * 15. Room becomes available after housekeeping turnaround.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { Stay, GuestFolio } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  findFolio,
  findOrder,
  advanceOrderStatus,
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
import {
  assertRecipeDeductionIdempotent,
} from '../helpers/inventoryAsserts';
import {
  step01_verifyGuestProfile,
  step02_bookRoom304,
  step03_simulatePayment,
  step04_receiveGeneratedAccessCode,
  step05_checkInGuest,
  step06_placeRestaurantOrder,
  step07_placeLoungeOrder,
  step08_verifyOrdersInAccount,
  step09_staffProcessesOrders,
  step10_guestMakesPartialPayment,
  step11_receptionInspectsConsolidatedBill,
  step12_guestChecksOut,
  step13_verifyFinalStatementAndReceipt,
  step14_verifyAccessCodeExpired,
  step15_roomTurnaroundToAvailable,
  runCanonical15StepJourney,
  type JourneyContext,
} from '../helpers/guestJourneyHelper';

describe('Tier 4 - Scenario 01: Canonical 15-Step Demonstration Journey', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should successfully execute the complete composite 15-step guest journey from end to end', () => {
    const ctx: JourneyContext = runCanonical15StepJourney();

    expect(ctx.guestName).toBe('Alexander Vance');
    expect(ctx.roomNumber).toBe('304');
    expect(findReservation(ctx.reservation!.id)?.status).toBe('checked_out');
    expect(findStay(ctx.stay!.id)?.status).toBe('completed');
    expect(findStay(ctx.stay!.id)?.accessCodeStatus).toBe('EXPIRED');
    expect(ctx.finalFolio?.status).toBe('closed');
    expect(ctx.receiptId).toBeDefined();

    // Verify room is back to AVAILABLE and INSPECTED
    const room = findRoom(ctx.roomNumber);
    expect(room?.occupancyStatus).toBe('AVAILABLE');
    expect(room?.housekeepingStatus).toBe('INSPECTED');
  });

  it('should verify detailed step-by-step state transitions and assertions across all 15 stages', () => {
    // Step 1: Guest profile verification
    const ctx = step01_verifyGuestProfile();
    expect(ctx.guestId).toBe('guest_vance_01');
    expect(ctx.guestName).toBe('Alexander Vance');
    expect(ctx.roomNumber).toBe('304');

    // Step 2: Book Room 304
    const reservation = step02_bookRoom304(ctx);
    expect(reservation.id).toBeDefined();
    expect(reservation.reference).toBe('RES-VANCE-304');
    expect(reservation.roomNumber).toBe('304');
    expect(reservation.status).toBe('confirmed');

    // Step 3: Complete simulated payment ($200 deposit)
    step03_simulatePayment(ctx);
    const updatedRes = findReservation(reservation.id);
    expect(updatedRes?.depositPaid).toBe(200);
    expect(updatedRes?.paymentStatus).toBe('partially_paid');

    // Step 4: Receive generated access code (LNLNLN format)
    const accessCode = step04_receiveGeneratedAccessCode(ctx);
    assertValidAccessCodeFormat(accessCode);

    // Step 5: Check in at front desk
    const stay = step05_checkInGuest(ctx);
    expect(stay.status).toBe('active');
    expect(stay.roomNumber).toBe('304');
    assertCodeLifecycle(stay.id, 'ACTIVE');

    const occupiedRoom = findRoom('304');
    expect(occupiedRoom?.occupancyStatus).toBe('OCCUPIED');

    // Initial folio exists with accommodation charges, tax, and deposit credited
    const initialSummary = assertFolioBalanceInvariant(stay.id);
    expect(initialSummary.totalCharges).toBeGreaterThan(0);
    expect(initialSummary.totalPayments).toBe(200); // Deposit

    // Step 6: Order dining (Wagyu Ribeye charged to room)
    const restOrder = step06_placeRestaurantOrder(ctx);
    expect(restOrder.department).toBe('restaurant');
    expect(restOrder.status).toBe('pending');
    expect(restOrder.paymentMethod).toBe('charged_to_room');

    // Step 7: Order lounge (Smoked Old Fashioned charged to room)
    const loungeOrder = step07_placeLoungeOrder(ctx);
    expect(loungeOrder.department).toBe('lounge');
    expect(loungeOrder.status).toBe('pending');
    expect(loungeOrder.paymentMethod).toBe('charged_to_room');

    // Step 8: Both orders appear in guest folio with zero double counting
    step08_verifyOrdersInAccount(ctx);
    assertNoDoubleCounting(stay.id, restOrder.id, 'charged_to_room');
    assertNoDoubleCounting(stay.id, loungeOrder.id, 'charged_to_room');

    const midSummary = assertFolioBalanceInvariant(stay.id);
    expect(midSummary.diningCharges).toBeGreaterThan(0);
    expect(midSummary.loungeCharges).toBeGreaterThan(0);

    // Step 9: Staff processes orders via KDS Kanban to Delivered
    step09_staffProcessesOrders(ctx);
    const updatedRestOrder = findOrder(restOrder.id, 'restaurant');
    const updatedLoungeOrder = findOrder(loungeOrder.id, 'lounge');
    expect(updatedRestOrder?.status).toBe('delivered');
    expect(updatedRestOrder?.isInventoryDeducted).toBe(true);
    expect(updatedLoungeOrder?.status).toBe('delivered');
    expect(updatedLoungeOrder?.isInventoryDeducted).toBe(true);

    // Assert idempotency of recipe deduction
    assertRecipeDeductionIdempotent(restOrder.id, 'restaurant');
    assertRecipeDeductionIdempotent(loungeOrder.id, 'lounge');

    // Step 10: Guest makes partial payment ($200) via portal
    step10_guestMakesPartialPayment(ctx);
    assertPaymentRecorded(stay.id, 200, 'online');
    const afterPartialSummary = assertFolioBalanceInvariant(stay.id);
    expect(afterPartialSummary.totalPayments).toBe(400); // 200 deposit + 200 portal

    // Step 11: Reception inspects consolidated bill
    step11_receptionInspectsConsolidatedBill(ctx);
    const preCheckoutSummary = assertFolioBalanceInvariant(stay.id);
    expect(preCheckoutSummary.outstandingBalance).toBeGreaterThan(0);

    // Step 12: Guest checks out with credit card
    const checkoutResult = step12_guestChecksOut(ctx);
    expect(checkoutResult.receiptId).toBeDefined();
    expect(checkoutResult.folio.status).toBe('closed');

    // Step 13: Final statement and receipt generated
    step13_verifyFinalStatementAndReceipt(ctx);
    assertFolioSettled(stay.id);

    // Step 14: Access code expires
    step14_verifyAccessCodeExpired(ctx);
    assertCodeLifecycle(stay.id, 'EXPIRED');

    // Step 15: Room housekeeping turnaround to AVAILABLE
    step15_roomTurnaroundToAvailable(ctx);
    const finalRoom = findRoom('304');
    expect(finalRoom?.occupancyStatus).toBe('AVAILABLE');
    expect(finalRoom?.housekeepingStatus).toBe('INSPECTED');
  });

  it('should maintain strict financial ledger invariant at all times during guest stay', () => {
    const ctx = step01_verifyGuestProfile();
    step02_bookRoom304(ctx);
    step03_simulatePayment(ctx);
    step04_receiveGeneratedAccessCode(ctx);
    const stay = step05_checkInGuest(ctx);

    // Invariant holds at checkin
    assertFolioBalanceInvariant(stay.id);

    // Invariant holds after dining
    step06_placeRestaurantOrder(ctx);
    assertFolioBalanceInvariant(stay.id);

    // Invariant holds after lounge
    step07_placeLoungeOrder(ctx);
    assertFolioBalanceInvariant(stay.id);

    // Invariant holds after payment
    step10_guestMakesPartialPayment(ctx);
    assertFolioBalanceInvariant(stay.id);

    // Invariant holds after checkout
    step12_guestChecksOut(ctx);
    assertFolioBalanceInvariant(stay.id);
    assertFolioSettled(stay.id);
  });
});
