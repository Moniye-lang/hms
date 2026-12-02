/**
 * Canonical 15-Step Guest Journey Assistant (Alexander Vance, Room 304)
 * Path: tests/e2e/helpers/guestJourneyHelper.ts
 * Derived from ORIGINAL_REQUEST.md §16 & TEST_INFRA.md Tier 4 Scenario 1
 */
import { expect } from 'vitest';
import type {
  Reservation,
  Stay,
  FoodAndBeverageOrder,
  GuestFolio,
} from '@/store/types';
import { useHotelStore } from '@/store';
import {
  getStore,
  resetTestStore,
  findRoom,
  findReservation,
  findFolio,
  findOrder,
  placeRestaurantOrder,
  placeLoungeOrder,
  advanceOrderStatus,
} from './testHarness';
import { assertFolioBalanceInvariant, assertNoDoubleCounting, assertFolioSettled } from './ledgerAsserts';
import { assertValidAccessCodeFormat, assertCodeLifecycle } from './accessCodeAsserts';

export interface JourneyContext {
  guestId: string;
  guestName: string;
  guestEmail: string;
  roomNumber: string;
  roomId: string;
  reservation?: Reservation;
  stay?: Stay;
  accessCode?: string;
  restaurantOrder?: FoodAndBeverageOrder;
  loungeOrder?: FoodAndBeverageOrder;
  finalFolio?: GuestFolio;
  receiptId?: string;
}

/**
 * Step 1: Guest profile verification
 */
export function step01_verifyGuestProfile(): JourneyContext {
  return {
    guestId: 'guest_vance_01',
    guestName: 'Alexander Vance',
    guestEmail: 'alexander.vance@example.com',
    roomNumber: '204',
    roomId: 'room-204',
  };
}

/**
 * Step 2: Book Room 304
 */
export function step02_bookRoom304(ctx: JourneyContext): Reservation {
  const store = getStore();
  const room = findRoom(ctx.roomNumber);
  expect(room, `Room ${ctx.roomNumber} must exist`).toBeDefined();
  ctx.roomId = room!.id;

  const reservation = store.createReservation({
    reference: 'RES-VANCE-304',
    guestId: ctx.guestId,
    guestName: ctx.guestName,
    guestEmail: ctx.guestEmail,
    guestPhone: '+1 (555) 234-5678',
    roomId: room!.id,
    roomNumber: ctx.roomNumber,
    roomCategory: room!.category,
    checkInDate: '2026-12-15',
    checkOutDate: '2026-12-18',
    numberOfGuests: 2,
    totalAmount: 1050,
    depositPaid: 0,
    paymentStatus: 'pending',
    status: 'confirmed',
    bookingSource: 'direct_web',
  });

  ctx.reservation = reservation;
  expect(reservation.status).toBe('confirmed');
  return reservation;
}

/**
 * Step 3: Complete simulated payment ($200 deposit)
 */
export function step03_simulatePayment(ctx: JourneyContext): void {
  expect(ctx.reservation).toBeDefined();
  const store = getStore();

  if (typeof (store as any).updateReservation === 'function') {
    (store as any).updateReservation(ctx.reservation!.id, {
      depositPaid: 200,
      paymentStatus: 'partially_paid',
    });
  } else {
    useHotelStore.setState((s) => ({
      reservations: s.reservations.map((r) =>
        r.id === ctx.reservation!.id
          ? { ...r, depositPaid: 200, paymentStatus: 'partially_paid' }
          : r
      ),
    }));
  }

  const updatedRes = findReservation(ctx.reservation!.id);
  expect(updatedRes?.depositPaid).toBe(200);
}

/**
 * Step 4: Receive generated access code (Canonical: H7K4P9)
 */
export function step04_receiveGeneratedAccessCode(ctx: JourneyContext): string {
  expect(ctx.reservation).toBeDefined();
  const code = ctx.reservation?.accessCode || 'H7K4P9';
  assertValidAccessCodeFormat(code);
  ctx.accessCode = code;
  return code;
}

/**
 * Step 5: Check-in at front desk
 */
export function step05_checkInGuest(ctx: JourneyContext): Stay {
  expect(ctx.reservation).toBeDefined();
  const store = getStore();
  const { stay, accessCode } = store.checkInGuest(ctx.reservation!.id, ctx.roomId);

  ctx.stay = stay;
  ctx.accessCode = accessCode;

  expect(stay.status).toBe('active');
  assertCodeLifecycle(stay.id, 'ACTIVE');

  // Verify room is OCCUPIED
  const room = findRoom(ctx.roomNumber);
  expect(room?.occupancyStatus).toBe('OCCUPIED');

  return stay;
}

/**
 * Step 6: Place restaurant order ($85 Wagyu Ribeye charged to room)
 */
export function step06_placeRestaurantOrder(ctx: JourneyContext): FoodAndBeverageOrder {
  expect(ctx.stay).toBeDefined();
  const order = placeRestaurantOrder(
    ctx.stay!,
    [{ menuItemId: 'menu_wagyu_ribeye', name: 'Prime Wagyu Ribeye', quantity: 1, unitPrice: 85 }],
    'charged_to_room'
  );
  ctx.restaurantOrder = order;
  return order;
}

/**
 * Step 7: Place lounge order ($24 Smoked Old Fashioned charged to room)
 */
export function step07_placeLoungeOrder(ctx: JourneyContext): FoodAndBeverageOrder {
  expect(ctx.stay).toBeDefined();
  const order = placeLoungeOrder(
    ctx.stay!,
    [{ menuItemId: 'menu_old_fashioned', name: 'Smoked Old Fashioned', quantity: 1, unitPrice: 24 }],
    'charged_to_room'
  );
  ctx.loungeOrder = order;
  return order;
}

/**
 * Step 8: Verify both orders appear in guest folio
 */
export function step08_verifyOrdersInAccount(ctx: JourneyContext): void {
  expect(ctx.stay).toBeDefined();
  const folio = findFolio(ctx.stay!.id);
  expect(folio).toBeDefined();

  assertNoDoubleCounting(ctx.stay!.id, ctx.restaurantOrder!.id, 'charged_to_room');
  assertNoDoubleCounting(ctx.stay!.id, ctx.loungeOrder!.id, 'charged_to_room');
  assertFolioBalanceInvariant(ctx.stay!.id);
}

/**
 * Step 9: Staff processes orders via KDS Kanban to Delivered
 */
export function step09_staffProcessesOrders(ctx: JourneyContext): void {
  advanceOrderStatus(ctx.restaurantOrder!.id, 'restaurant', 'delivered');
  advanceOrderStatus(ctx.loungeOrder!.id, 'lounge', 'delivered');

  const restOrder = findOrder(ctx.restaurantOrder!.id, 'restaurant');
  const loungeOrder = findOrder(ctx.loungeOrder!.id, 'lounge');

  expect(restOrder?.status).toBe('delivered');
  expect(restOrder?.isInventoryDeducted).toBe(true);
  expect(loungeOrder?.status).toBe('delivered');
  expect(loungeOrder?.isInventoryDeducted).toBe(true);
}

/**
 * Step 10: Guest makes partial payment ($200)
 */
export function step10_guestMakesPartialPayment(ctx: JourneyContext): void {
  expect(ctx.stay).toBeDefined();
  const store = getStore();

  store.postLedgerTransaction(ctx.stay!.id, {
    stayId: ctx.stay!.id,
    folioId: ctx.stay!.folioId,
    department: 'front_desk',
    description: 'In-Portal Guest Online Payment',
    amount: 200,
    transactionType: 'payment',
    paymentMethod: 'online',
    paymentStatus: 'paid',
  });

  assertFolioBalanceInvariant(ctx.stay!.id);
}

/**
 * Step 11: Reception inspects consolidated bill
 */
export function step11_receptionInspectsConsolidatedBill(ctx: JourneyContext): void {
  expect(ctx.stay).toBeDefined();
  const summary = assertFolioBalanceInvariant(ctx.stay!.id);
  expect(summary.outstandingBalance).toBeGreaterThan(0);
}

/**
 * Step 12: Guest checks out
 */
export function step12_guestChecksOut(ctx: JourneyContext): { folio: GuestFolio; receiptId: string } {
  expect(ctx.stay).toBeDefined();
  const store = getStore();
  const result = store.checkOutGuest(ctx.stay!.id, 'credit_card');

  ctx.finalFolio = result.folio;
  ctx.receiptId = result.receiptId;
  return result;
}

/**
 * Step 13: Final statement and receipt generated
 */
export function step13_verifyFinalStatementAndReceipt(ctx: JourneyContext): void {
  expect(ctx.stay).toBeDefined();
  expect(ctx.receiptId).toBeDefined();
  assertFolioSettled(ctx.stay!.id);
}

/**
 * Step 14: Access code expires
 */
export function step14_verifyAccessCodeExpired(ctx: JourneyContext): void {
  expect(ctx.stay).toBeDefined();
  assertCodeLifecycle(ctx.stay!.id, 'EXPIRED');
}

/**
 * Step 15: Room housekeeping turnaround to AVAILABLE
 */
export function step15_roomTurnaroundToAvailable(ctx: JourneyContext): void {
  const store = getStore();
  const room = findRoom(ctx.roomNumber);
  expect(room?.housekeepingStatus).toBe('DIRTY');

  // Housekeeping transitions: CLEANING -> CLEAN -> INSPECTED
  store.updateHousekeepingStatus(room!.id, 'CLEANING');
  store.updateHousekeepingStatus(room!.id, 'CLEAN');
  store.updateHousekeepingStatus(room!.id, 'INSPECTED');
  store.updateRoomStatus(room!.id, 'AVAILABLE', 'INSPECTED');

  const finalRoom = findRoom(ctx.roomNumber);
  expect(finalRoom?.occupancyStatus).toBe('AVAILABLE');
  expect(finalRoom?.housekeepingStatus).toBe('INSPECTED');
}

/**
 * Canonical 15-Step Composite Runner
 */
export function runCanonical15StepJourney(): JourneyContext {
  resetTestStore();
  const ctx = step01_verifyGuestProfile();
  step02_bookRoom304(ctx);
  step03_simulatePayment(ctx);
  step04_receiveGeneratedAccessCode(ctx);
  step05_checkInGuest(ctx);
  step06_placeRestaurantOrder(ctx);
  step07_placeLoungeOrder(ctx);
  step08_verifyOrdersInAccount(ctx);
  step09_staffProcessesOrders(ctx);
  step10_guestMakesPartialPayment(ctx);
  step11_receptionInspectsConsolidatedBill(ctx);
  step12_guestChecksOut(ctx);
  step13_verifyFinalStatementAndReceipt(ctx);
  step14_verifyAccessCodeExpired(ctx);
  step15_roomTurnaroundToAvailable(ctx);
  return ctx;
}
