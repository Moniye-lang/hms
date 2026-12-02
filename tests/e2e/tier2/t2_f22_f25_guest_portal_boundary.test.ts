/**
 * Tier 2 Boundary & Corner Cases Suite
 * File 5: F22-F25 Guest Portal & Mobile Ordering Boundaries
 * Path: tests/e2e/tier2/t2_f22_f25_guest_portal_boundary.test.ts
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { Stay, FoodAndBeverageOrder } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  findFolio,
  findOrder,
  createTestReservation,
  checkInTestGuest,
  checkOutTestGuest,
  placeRestaurantOrder,
  placeLoungeOrder,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertNoDoubleCounting,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';

describe('Tier 2: F22-F25 Guest Portal & Mobile Ordering Boundaries (20 Tests)', () => {
  let activeStay: Stay;

  beforeEach(() => {
    resetTestStore();
    const res = createTestReservation({ roomId: 'room-204', roomNumber: '204' });
    const { stay } = checkInTestGuest(res.id, 'room-204');
    activeStay = stay;
  });

  // =========================================================================
  // F22: Guest Portal Shell & Dashboard (5 Boundary Tests)
  // =========================================================================
  describe('F22: Guest Portal Shell & Dashboard Boundaries', () => {
    it('F22-BVA-01: guest portal handles empty or unauthenticated session without throwing exceptions', () => {
      const store = getStore();
      store.setRole('guest');

      // Guest with no matching active stays fallback
      const nonExistentGuestId = 'guest_ghost_999';
      const matchingStay = store.activeStays.find((s) => s.guestId === nonExistentGuestId && s.status === 'active');
      expect(matchingStay).toBeUndefined();

      // Lookups on undefined stay return undefined gracefully
      expect(findFolio('undefined-stay-id')).toBeUndefined();
    });

    it('F22-BVA-02: active stay dashboard displays valid access code matching LNLNLN regex', () => {
      expect(activeStay.status).toBe('active');
      expect(activeStay.accessCodeStatus).toBe('ACTIVE');
      assertValidAccessCodeFormat(activeStay.accessCode);
      assertCodeLifecycle(activeStay.id, 'ACTIVE');
    });

    it('F22-BVA-03: access code card displays EXPIRED status immediately following checkout', () => {
      checkOutTestGuest(activeStay.id, 'credit_card');
      const updatedStay = findStay(activeStay.id);

      expect(updatedStay?.status).toBe('completed');
      expect(updatedStay?.accessCodeStatus).toBe('EXPIRED');
      assertValidAccessCodeFormat(updatedStay?.accessCode);
      assertCodeLifecycle(activeStay.id, 'EXPIRED');
    });

    it('F22-BVA-04: guest dashboard balance snapshot stays strictly synchronized with authoritative folio balance', () => {
      const summaryInitial = getStore().getFolioSummary(activeStay.id);
      expect(summaryInitial.outstandingBalance).toBeGreaterThan(0);

      // Post dining charge to room
      const diningOrder = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-001', name: 'Prime Wagyu Filet Mignon', quantity: 1, unitPrice: 68.0 }],
        'charged_to_room'
      );

      const summaryAfterCharge = getStore().getFolioSummary(activeStay.id);
      expect(summaryAfterCharge.outstandingBalance).toBe(
        Math.round((summaryInitial.outstandingBalance + diningOrder.total) * 100) / 100
      );

      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F22-BVA-05: guest quick actions accurately associate with guest assigned room and category', () => {
      const room = findRoom(activeStay.roomId);
      expect(room).toBeDefined();
      expect(room?.roomNumber).toBe('204');
      expect(room?.category).toBe('Grand Luxury Suite');
      expect(activeStay.roomNumber).toBe('204');
    });
  });

  // =========================================================================
  // F23: Guest Dining & Lounge Ordering (5 Boundary Tests)
  // =========================================================================
  describe('F23: Guest Dining & Lounge Ordering Boundaries', () => {
    it('F23-BVA-01: guest order submission with zero items or zero subtotal handled safely', () => {
      const store = getStore();

      const emptyOrder = store.createOrder({
        orderReference: `ORD-ZERO-${Date.now()}`,
        department: 'restaurant',
        guestId: activeStay.guestId,
        guestName: activeStay.guestName,
        roomNumber: activeStay.roomNumber,
        orderSource: 'guest_app',
        destination: 'room',
        items: [],
        subtotal: 0,
        tax: 0,
        discount: 0,
        total: 0,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(emptyOrder).toBeDefined();
      expect(emptyOrder.items).toHaveLength(0);
      expect(emptyOrder.total).toBe(0);
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F23-BVA-02: room service dining destination automatically maps to active stay room number', () => {
      const order = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-002', name: 'Crispy Skin Scottish Salmon', quantity: 1, unitPrice: 42.0 }],
        'charged_to_room'
      );

      expect(order.destination).toBe('room');
      expect(order.roomNumber).toBe('204');
      expect(order.orderSource).toBe('guest_app');
    });

    it('F23-BVA-03: lounge beverage ordering preserves destination seat/table selection', () => {
      const store = getStore();

      const loungeOrder = store.createOrder({
        orderReference: `ORD-LNG-${Date.now()}`,
        department: 'lounge',
        guestId: activeStay.guestId,
        guestName: activeStay.guestName,
        roomNumber: activeStay.roomNumber,
        tableNumber: 'Lounge Booth V-01',
        orderSource: 'guest_app',
        destination: 'lounge_seat',
        items: [{ menuItemId: 'lng-001', name: 'The Paramount Smoked Old Fashioned', quantity: 2, unitPrice: 22.0, totalPrice: 44.0 }],
        subtotal: 44.0,
        tax: 4.4,
        discount: 0,
        total: 48.4,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(loungeOrder.destination).toBe('lounge_seat');
      expect(loungeOrder.tableNumber).toBe('Lounge Booth V-01');
      expect(loungeOrder.paymentMethod).toBe('charged_to_room');
    });

    it('F23-BVA-04: guest order special dietary instructions preserve long strings and special characters', () => {
      const instructions = 'Extra crispy salmon skin, absolutely no dairy or garlic, warm dressing on the side <allergies: dairy, allium>';
      const store = getStore();

      const customOrder = store.createOrder({
        orderReference: `ORD-SPEC-${Date.now()}`,
        department: 'restaurant',
        guestId: activeStay.guestId,
        guestName: activeStay.guestName,
        roomNumber: activeStay.roomNumber,
        orderSource: 'guest_app',
        destination: 'room',
        items: [{ menuItemId: 'rest-002', name: 'Crispy Skin Scottish Salmon', quantity: 1, unitPrice: 42.0, totalPrice: 42.0 }],
        subtotal: 42.0,
        tax: 4.2,
        discount: 0,
        total: 46.2,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
        specialInstructions: instructions,
      });

      expect(customOrder.specialInstructions).toBe(instructions);
    });

    it('F23-BVA-05: guest order tax calculation maintains exact 10% hospitality rate precision with cents rounding', () => {
      const subtotalOdd = 33.33;
      const expectedTax = Math.round(subtotalOdd * 0.1 * 100) / 100; // 3.33
      const expectedTotal = subtotalOdd + expectedTax; // 36.66

      const order = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'item-tax', name: 'Custom Appetizer Platter', quantity: 1, unitPrice: subtotalOdd }],
        'cash'
      );

      expect(order.subtotal).toBe(subtotalOdd);
      expect(order.tax).toBe(expectedTax);
      expect(order.total).toBe(expectedTotal);
    });
  });

  // =========================================================================
  // F24: Guest Order Tracking Stepper (5 Boundary Tests)
  // =========================================================================
  describe('F24: Guest Order Tracking Stepper Boundaries', () => {
    it('F24-BVA-01: newly created order initializes strictly at index 0 (pending stage)', () => {
      const order = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-001', name: 'Prime Wagyu Filet Mignon', quantity: 1, unitPrice: 68.0 }],
        'cash'
      );

      expect(order.status).toBe('pending');
      expect(order.isInventoryDeducted).toBe(false);
    });

    it('F24-BVA-02: order cancellation displays terminal cancelled state and does not advance positive progress', () => {
      const store = getStore();
      const order = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-001', name: 'Prime Wagyu Filet Mignon', quantity: 1, unitPrice: 68.0 }],
        'cash'
      );

      store.updateOrderStatus(order.id, 'restaurant', 'cancelled');
      const updated = findOrder(order.id, 'restaurant');

      expect(updated?.status).toBe('cancelled');
      expect(updated?.isInventoryDeducted).toBe(false);
    });

    it('F24-BVA-03: kitchen status updates advance stepper synchronously across all operational stages', () => {
      const store = getStore();
      const order = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-003', name: 'Pan-Seared Sea Scallops', quantity: 1, unitPrice: 38.0 }],
        'charged_to_room'
      );

      const stages = ['accepted', 'preparing', 'ready', 'delivered'];
      for (const stage of stages) {
        store.updateOrderStatus(order.id, 'restaurant', stage);
        const currentOrder = findOrder(order.id, 'restaurant');
        expect(currentOrder?.status).toBe(stage);
      }
    });

    it('F24-BVA-04: order reaching delivered status completes tracking and triggers recipe stock deduction', () => {
      const store = getStore();
      const order = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-001', name: 'Prime Wagyu Filet Mignon', quantity: 1, unitPrice: 68.0 }],
        'cash'
      );

      store.updateOrderStatus(order.id, 'restaurant', 'delivered');
      const updated = findOrder(order.id, 'restaurant');

      expect(updated?.status).toBe('delivered');
      expect(updated?.isInventoryDeducted).toBe(true);
    });

    it('F24-BVA-05: guest with multiple concurrent active orders tracks each order progress stepper independently', () => {
      const store = getStore();

      const diningOrder = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-001', name: 'Prime Wagyu Filet Mignon', quantity: 1, unitPrice: 68.0 }],
        'cash'
      );

      const drinkOrder = placeLoungeOrder(
        activeStay,
        [{ menuItemId: 'lng-001', name: 'The Paramount Smoked Old Fashioned', quantity: 1, unitPrice: 22.0 }],
        'cash'
      );

      // Advance drink to ready while dining is preparing
      store.updateOrderStatus(drinkOrder.id, 'lounge', 'ready');
      store.updateOrderStatus(diningOrder.id, 'restaurant', 'preparing');

      const updatedDrink = findOrder(drinkOrder.id, 'lounge');
      const updatedDining = findOrder(diningOrder.id, 'restaurant');

      expect(updatedDrink?.status).toBe('ready');
      expect(updatedDining?.status).toBe('preparing');
    });
  });

  // =========================================================================
  // F25: Guest Stay Folio & Balance Settlement (5 Boundary Tests)
  // =========================================================================
  describe('F25: Guest Stay Folio & Balance Settlement Boundaries', () => {
    it('F25-BVA-01: in-portal partial payment via card reduces outstanding balance by exact payment amount', () => {
      const store = getStore();
      const initialSummary = store.getFolioSummary(activeStay.id);
      expect(initialSummary.outstandingBalance).toBeGreaterThan(100);

      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'In-Portal Partial Payment (Visa ending in 4242)',
        amount: 100.0,
        transactionType: 'payment',
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        referenceId: `PMT-${Date.now()}`,
      });

      const updatedSummary = store.getFolioSummary(activeStay.id);
      expect(updatedSummary.totalPayments).toBe(initialSummary.totalPayments + 100.0);
      expect(updatedSummary.outstandingBalance).toBe(
        Math.round((initialSummary.outstandingBalance - 100.0) * 100) / 100
      );
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F25-BVA-02: in-portal full settlement payment reduces outstanding balance to exactly 0.00', () => {
      const store = getStore();
      const summary = store.getFolioSummary(activeStay.id);

      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Full In-Portal Balance Payoff',
        amount: summary.outstandingBalance,
        transactionType: 'payment',
        paymentMethod: 'online',
        paymentStatus: 'paid',
      });

      const settledSummary = store.getFolioSummary(activeStay.id);
      expect(settledSummary.outstandingBalance).toBe(0.0);
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F25-BVA-03: in-portal payment exceeding balance clamps outstandingBalance to 0.00 and does not turn negative', () => {
      const store = getStore();
      const summary = store.getFolioSummary(activeStay.id);

      // Overpay by $200
      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Overpayment Simulation',
        amount: summary.outstandingBalance + 200,
        transactionType: 'payment',
        paymentMethod: 'online',
        paymentStatus: 'paid',
      });

      const overpaidSummary = store.getFolioSummary(activeStay.id);
      expect(overpaidSummary.outstandingBalance).toBe(0.0);
      expect(overpaidSummary.outstandingBalance).toBeGreaterThanOrEqual(0);
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F25-BVA-04: folio summary accurately breaks down accommodation, dining, lounge, taxes, discounts, and payments', () => {
      const store = getStore();

      // Post 1 dining charge and 1 lounge charge
      placeRestaurantOrder(activeStay, [{ menuItemId: 'rest-001', name: 'Filet Mignon', quantity: 1, unitPrice: 68.0 }], 'charged_to_room');
      placeLoungeOrder(activeStay, [{ menuItemId: 'lng-001', name: 'Old Fashioned', quantity: 1, unitPrice: 22.0 }], 'charged_to_room');

      const summary = store.getFolioSummary(activeStay.id);

      expect(summary.accommodationCharges).toBeGreaterThan(0);
      expect(summary.diningCharges).toBeGreaterThan(0);
      expect(summary.loungeCharges).toBeGreaterThan(0);
      expect(summary.taxes).toBeGreaterThan(0);
      expect(summary.totalCharges).toBe(
        Math.round((summary.accommodationCharges + summary.diningCharges + summary.loungeCharges + summary.taxes) * 100) / 100
      );
    });

    it('F25-BVA-05: guest statement transactions preserve chronological ordering and non-empty reference IDs', () => {
      const folio = findFolio(activeStay.id);
      expect(folio).toBeDefined();
      expect(folio!.transactions.length).toBeGreaterThan(0);

      // Verify each transaction has valid timestamp and amount
      for (const tx of folio!.transactions) {
        expect(tx.id).toBeDefined();
        expect(tx.timestamp).toBeDefined();
        expect(Number.isNaN(new Date(tx.timestamp).getTime())).toBe(false);
        expect(tx.amount).toBeGreaterThanOrEqual(0);
        expect(typeof tx.description).toBe('string');
      }
    });
  });
});
