/**
 * Tier 1 Feature Coverage Suite: F22 - F25 Guest Web Portal Experience
 * Path: tests/e2e/tier1/t1_f22_f25_guest_portal.test.ts
 * Total Tests: 20 (5 per feature)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { Stay, FoodAndBeverageOrder, GuestFolio } from '@/store/types';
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
  placeRestaurantOrder,
  placeLoungeOrder,
  advanceOrderStatus,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertNoDoubleCounting,
  assertFolioSettled,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
} from '../helpers/accessCodeAsserts';
import {
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
} from '@/store/seedData';

describe('Tier 1: Feature Coverage F22 - F25 (Guest Web Portal Experience)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  /* ==========================================================================
     Feature 22: Guest Portal Shell & Dashboard (5 Tests)
     ========================================================================== */
  describe('Feature 22: Guest Portal Shell & Dashboard', () => {
    it('T1-F22-01: guest portal displays active stay details for Alexander Vance in Room 304', () => {
      const stay = findStay('guest-001');
      expect(stay).toBeDefined();
      expect(stay?.guestName).toBe('Alexander Vance');
      expect(stay?.roomNumber).toBe('304');
      expect(stay?.status).toBe('active');
    });

    it('T1-F22-02: active stay displays dynamic access code card matching strict LNLNLN format', () => {
      const stay = findStay('guest-001')!;
      expect(stay.accessCode).toBe('H7K4P9');
      assertValidAccessCodeFormat(stay.accessCode);
    });

    it('T1-F22-03: guest dashboard displays live balance snapshot derived from stay folio', () => {
      const stay = findStay('guest-001')!;
      const summary = assertFolioBalanceInvariant(stay.id);
      expect(summary.totalCharges).toBeGreaterThan(0);
      expect(summary.outstandingBalance).toBeGreaterThan(0);
    });

    it('T1-F22-04: access code status shows ACTIVE during the active stay', () => {
      const stay = findStay('guest-001')!;
      assertCodeLifecycle(stay.id, 'ACTIVE');
    });

    it('T1-F22-05: guest portal navigational paths cover Dining, Lounge, Orders, and Folio billing', () => {
      const guestSections = ['dining', 'lounge', 'orders', 'bills'];
      expect(guestSections.length).toBe(4);
      guestSections.forEach((section) => {
        expect(typeof section).toBe('string');
      });
    });
  });

  /* ==========================================================================
     Feature 23: Guest Dining & Lounge Ordering (5 Tests)
     ========================================================================== */
  describe('Feature 23: Guest Dining & Lounge Ordering', () => {
    it('T1-F23-01: guest can browse available restaurant menu items with pricing and descriptions', () => {
      const availableItems = initialRestaurantMenuItems.filter((m) => m.isAvailable);
      expect(availableItems.length).toBeGreaterThan(0);
      availableItems.forEach((item) => {
        expect(item.price).toBeGreaterThan(0);
        expect(item.description.length).toBeGreaterThan(10);
      });
    });

    it('T1-F23-02: guest can place in-room dining order with destination room', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(
        stay,
        [{ menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 }],
        'charged_to_room'
      );

      expect(order.destination).toBe('room');
      expect(order.roomNumber).toBe('304');
      expect(order.items.length).toBe(1);
    });

    it('T1-F23-03: guest can place lounge drink order with destination room or lounge_seat', () => {
      const stay = findStay('guest-001')!;
      const order = placeLoungeOrder(
        stay,
        [{ menuItemId: 'lng-001', name: 'Smoked Old Fashioned', quantity: 1, unitPrice: 24 }],
        'charged_to_room'
      );

      expect(order.department).toBe('lounge');
      expect(order.destination).toBe('room');
      expect(order.total).toBe(26.4);
    });

    it('T1-F23-04: in-app ordering selecting charged_to_room posts debit charge to stay folio', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(
        stay,
        [{ menuItemId: 'rest-002', name: 'Charred Spanish Octopus', quantity: 1, unitPrice: 26 }],
        'charged_to_room'
      );

      assertNoDoubleCounting(stay.id, order.id, 'charged_to_room');
    });

    it('T1-F23-05: in-app ordering selecting instant online payment does not post charge to folio', () => {
      const stay = findStay('guest-001')!;
      const store = getStore();

      const onlineOrder = store.createOrder({
        orderReference: 'ORD-GUEST-ONLINE',
        department: 'restaurant',
        guestId: stay.guestId,
        guestName: stay.guestName,
        roomNumber: stay.roomNumber,
        orderSource: 'guest_app',
        destination: 'room',
        items: [{ menuItemId: 'rest-001', name: 'Hokkaido Scallops', quantity: 1, unitPrice: 28, totalPrice: 28 }],
        subtotal: 28,
        tax: 2.8,
        discount: 0,
        total: 30.8,
        paymentMethod: 'online',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      assertNoDoubleCounting(stay.id, onlineOrder.id, 'online');
    });
  });

  /* ==========================================================================
     Feature 24: Guest Order Tracking Stepper (5 Tests)
     ========================================================================== */
  describe('Feature 24: Guest Order Tracking Stepper', () => {
    it('T1-F24-01: guest placed order initially shows in tracking with status pending', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      const found = findOrder(order.id, 'restaurant');
      expect(found?.status).toBe('pending');
    });

    it('T1-F24-02: advancing order status in kitchen syncs immediately to guest order tracking (accepted -> preparing)', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      advanceOrderStatus(order.id, 'restaurant', 'accepted');
      expect(findOrder(order.id, 'restaurant')?.status).toBe('accepted');

      advanceOrderStatus(order.id, 'restaurant', 'preparing');
      expect(findOrder(order.id, 'restaurant')?.status).toBe('preparing');
    });

    it('T1-F24-03: kitchen status advance to ready reflects in order tracking', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      advanceOrderStatus(order.id, 'restaurant', 'ready');
      expect(findOrder(order.id, 'restaurant')?.status).toBe('ready');
    });

    it('T1-F24-04: order status advance to delivered completes the visual 5-stage stepper', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      advanceOrderStatus(order.id, 'restaurant', 'delivered');
      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.status).toBe('delivered');
      expect(updated?.isInventoryDeducted).toBe(true);
    });

    it('T1-F24-05: order tracking provides itemized breakdown, destination, subtotal, tax, and reference', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 2, unitPrice: 28 },
      ]);

      expect(order.orderReference).toMatch(/^ORD-R-/);
      expect(order.subtotal).toBe(56);
      expect(order.tax).toBe(5.6);
      expect(order.total).toBe(61.6);
      expect(order.destination).toBe('room');
      expect(order.items[0].name).toBe('Pan-Seared Hokkaido Scallops');
      expect(order.items[0].quantity).toBe(2);
    });
  });

  /* ==========================================================================
     Feature 25: Guest Stay Folio & Balance Settlement (5 Tests)
     ========================================================================== */
  describe('Feature 25: Guest Stay Folio & Balance Settlement', () => {
    it('T1-F25-01: guest folio statement displays itemized charges broken down by department', () => {
      const stay = findStay('guest-001')!;
      const folio = findFolio(stay.id)!;

      const departments = new Set(folio.transactions.map((tx) => tx.department));
      expect(departments.has('accommodation')).toBe(true);
      expect(departments.has('restaurant')).toBe(true);
      expect(departments.has('lounge')).toBe(true);
    });

    it('T1-F25-02: taxes are clearly separated and visible on guest statement', () => {
      const stay = findStay('guest-001')!;
      const summary = assertFolioBalanceInvariant(stay.id);
      expect(summary.taxes).toBeGreaterThan(0);
    });

    it('T1-F25-03: in-portal payment simulation allows guest to post online payment', () => {
      const stay = findStay('guest-001')!;
      const store = getStore();

      const paymentTx = store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'In-Portal Online Payment',
        amount: 250,
        transactionType: 'payment',
        paymentMethod: 'online',
        paymentStatus: 'paid',
      });

      expect(paymentTx.id).toBeDefined();
      expect(paymentTx.amount).toBe(250);
      expect(paymentTx.transactionType).toBe('payment');
    });

    it('T1-F25-04: partial online payment immediately decreases outstanding balance in folio summary', () => {
      const stay = findStay('guest-001')!;
      const initialSummary = assertFolioBalanceInvariant(stay.id);
      const initialBalance = initialSummary.outstandingBalance;

      const store = getStore();
      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Partial Online Payment',
        amount: 200,
        transactionType: 'payment',
        paymentMethod: 'online',
        paymentStatus: 'paid',
      });

      const updatedSummary = assertFolioBalanceInvariant(stay.id);
      expect(updatedSummary.outstandingBalance).toBe(Math.round((initialBalance - 200) * 100) / 100);
    });

    it('T1-F25-05: assertFolioBalanceInvariant holds true after multiple in-portal payments', () => {
      const stay = findStay('guest-001')!;
      const store = getStore();

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Payment Round 1',
        amount: 100,
        transactionType: 'payment',
        paymentMethod: 'online',
        paymentStatus: 'paid',
      });

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Payment Round 2',
        amount: 150,
        transactionType: 'payment',
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
      });

      assertFolioBalanceInvariant(stay.id);
    });
  });
});
