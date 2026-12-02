/**
 * Milestone 7 Phase 2 - Tier 5: Adversarial Stress Test Suite
 * Path: tests/e2e/tier5/t5_02_operations_pos_inventory_adversarial.test.ts
 * 
 * Verifies white-box robustness across:
 * 1. POS discount boundary conditions (zero discount, 100% discount, discount amount clamp to subtotal, tax calculation consistency).
 * 2. KDS multi-destination handling (Room delivery vs Table seating vs Bar Pickup), status lifecycle validations, and out-of-order transition prevention.
 * 3. Lounge tab edge cases (opening multiple tabs for same guest, adding zero-price items, transferring large tabs with multiple rounds to room folios, checking out stay with un-transferred open tabs).
 * 4. Inventory depletion races and boundary limits (ordering when stock is exactly 0, negative restock validation, multiple simultaneous deductions).
 * 5. Recipe deduction idempotency: rapid repeated transitions or duplicate deduction attempts on completed orders must not deplete stock more than once (isInventoryDeducted guard verification).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type {
  FoodAndBeverageOrder,
  OrderPreparationStatus,
  PaymentMethod,
  Stay,
  GuestFolio,
  MenuItem,
  InventoryItem,
  LoungeTab,
  DiningDestination,
} from '@/store/types';
import {
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
  initialInventoryItems,
} from '@/store/seedData';
import { roundToCents, calculateFolioSummary } from '@/lib/ledgerCalculations';
import {
  resetTestStore,
  getStore,
  findOrder,
  findInventoryItem,
  findLoungeTab,
  findStay,
  findFolio,
  createTestReservation,
  checkInTestGuest,
} from '../helpers/testHarness';
import {
  assertFolioBalanceInvariant,
  assertNoDoubleCounting,
  assertFolioSettled,
} from '../helpers/ledgerAsserts';
import {
  assertRecipeDeductionIdempotent,
  assertStockLevel,
  assertInventoryMovementLogged,
  assertLowStockAlert,
} from '../helpers/inventoryAsserts';

describe('Tier 5 - Adversarial Verifier: Operations, POS & Inventory (M7-P2)', () => {
  let testStay: Stay;

  beforeEach(() => {
    resetTestStore();
    const res = createTestReservation({ roomId: 'room-101', roomNumber: '101' });
    const { stay } = checkInTestGuest(res.id, 'room-101');
    testStay = stay;
  });

  /* ==========================================================================
     PROBE 1: POS Discount Boundary Conditions & Mathematical Integrity
     ========================================================================== */
  describe('Probe 1: POS Discount Boundary Conditions & Mathematical Integrity', () => {
    it('1.1 should correctly calculate 0% discount and $0 fixed discount preserving standard 9% tax', () => {
      const subtotal = 150.0;
      const discountAmount = 0.0;

      // Mathematical logic matching POSTerminal & DiscountModal
      const taxableAmount = Math.max(0, subtotal - discountAmount);
      const tax = Math.round(taxableAmount * 0.09 * 100) / 100;
      const grandTotal = Math.max(0, Math.round((taxableAmount + tax) * 100) / 100);

      expect(taxableAmount).toBe(150.0);
      expect(tax).toBe(13.5); // 150 * 0.09 = 13.50
      expect(grandTotal).toBe(163.5);

      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-TEST-DISC-01',
        department: 'restaurant',
        guestId: testStay.guestId,
        guestName: testStay.guestName,
        roomNumber: testStay.roomNumber,
        orderSource: 'staff_pos',
        destination: 'room',
        items: [
          {
            menuItemId: 'rest-005',
            name: 'Prime Dry-Aged Filet Mignon (8oz)',
            quantity: 2,
            unitPrice: 75.0,
            totalPrice: 150.0,
          },
        ],
        subtotal,
        tax,
        discount: discountAmount,
        total: grandTotal,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(order.subtotal).toBe(150.0);
      expect(order.discount).toBe(0.0);
      expect(order.tax).toBe(13.5);
      expect(order.total).toBe(163.5);

      // Verify room charge ledger entry matches total
      const folio = findFolio(testStay.id);
      expect(folio).toBeDefined();
      const diningTx = folio?.transactions.find((tx) => tx.referenceId === order.id);
      expect(diningTx).toBeDefined();
      expect(diningTx?.amount).toBe(163.5);
    });

    it('1.2 should process 100% discount (Manager Comp) yielding zero tax and zero total', () => {
      const subtotal = 240.0;
      const discountPercent = 100;

      // 100% discount calculation
      const calculatedDiscount = Math.min(subtotal, Math.round(((subtotal * discountPercent) / 100) * 100) / 100);
      const taxableAmount = Math.max(0, subtotal - calculatedDiscount);
      const tax = Math.round(taxableAmount * 0.09 * 100) / 100;
      const grandTotal = Math.max(0, Math.round((taxableAmount + tax) * 100) / 100);

      expect(calculatedDiscount).toBe(240.0);
      expect(taxableAmount).toBe(0.0);
      expect(tax).toBe(0.0);
      expect(grandTotal).toBe(0.0);

      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-TEST-DISC-100',
        department: 'restaurant',
        guestName: 'VIP Comp Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-1',
        items: [
          {
            menuItemId: 'rest-004',
            name: 'Wagyu Beef Carpaccio',
            quantity: 5,
            unitPrice: 32.0,
            totalPrice: 160.0,
          },
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 2,
            unitPrice: 28.0,
            totalPrice: 56.0,
          },
        ],
        subtotal,
        tax,
        discount: calculatedDiscount,
        total: grandTotal,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(order.total).toBe(0.0);
      expect(order.discount).toBe(240.0);
      expect(order.tax).toBe(0.0);
    });

    it('1.3 should clamp over-sized discounts to subtotal preventing negative totals', () => {
      const subtotal = 75.0;
      const oversizedFixedDiscount = 150.0; // Attempting $150 voucher on $75 meal

      // DiscountModal clamping formula: Math.min(subtotal, discountValue)
      const clampedDiscount = Math.min(subtotal, oversizedFixedDiscount);
      const taxableAmount = Math.max(0, subtotal - clampedDiscount);
      const tax = Math.round(taxableAmount * 0.09 * 100) / 100;
      const grandTotal = Math.max(0, Math.round((taxableAmount + tax) * 100) / 100);

      expect(clampedDiscount).toBe(75.0);
      expect(taxableAmount).toBe(0.0);
      expect(tax).toBe(0.0);
      expect(grandTotal).toBe(0.0);
      expect(grandTotal).toBeGreaterThanOrEqual(0.0);
    });

    it('1.4 should maintain exact penny rounding precision for fractional discounts (15% off $43.33)', () => {
      const subtotal = 43.33;
      const discountPercent = 15;

      // Raw: 43.33 * 0.15 = 6.4995 -> 6.50
      const calculatedDiscount = Math.min(subtotal, Math.round(((subtotal * discountPercent) / 100) * 100) / 100);
      expect(calculatedDiscount).toBe(6.5);

      const taxableAmount = Math.max(0, roundToCents(subtotal - calculatedDiscount)); // 43.33 - 6.50 = 36.83
      expect(taxableAmount).toBe(36.83);

      // Tax: 36.83 * 0.09 = 3.3147 -> 3.31
      const tax = Math.round(taxableAmount * 0.09 * 100) / 100;
      expect(tax).toBe(3.31);

      // Grand total: 36.83 + 3.31 = 40.14
      const grandTotal = Math.max(0, Math.round((taxableAmount + tax) * 100) / 100);
      expect(grandTotal).toBe(40.14);

      // Invariant: grandTotal === taxableAmount + tax
      expect(roundToCents(grandTotal - taxableAmount - tax)).toBe(0);
    });

    it('1.5 should handle zero-subtotal carts without NaN, division by zero, or crashes', () => {
      const subtotal = 0.0;
      const discountPercent = 20;

      const calculatedDiscount = Math.min(subtotal, Math.round(((subtotal * discountPercent) / 100) * 100) / 100);
      const taxableAmount = Math.max(0, subtotal - calculatedDiscount);
      const tax = Math.round(taxableAmount * 0.09 * 100) / 100;
      const grandTotal = Math.max(0, Math.round((taxableAmount + tax) * 100) / 100);

      expect(calculatedDiscount).toBe(0.0);
      expect(taxableAmount).toBe(0.0);
      expect(tax).toBe(0.0);
      expect(grandTotal).toBe(0.0);
      expect(Number.isNaN(grandTotal)).toBe(false);
    });

    it('1.6 should post exact discounted net amount to stay folio when charged to room', () => {
      const store = getStore();
      const initialSummary = calculateFolioSummary(findFolio(testStay.id));
      const initialOutstanding = initialSummary.outstandingBalance;

      const subtotal = 100.0;
      const discount = 20.0; // 20% courtesy
      const taxableAmount = subtotal - discount; // 80.0
      const tax = 7.2; // 80 * 0.09
      const total = 87.2; // 80 + 7.20

      const order = store.createOrder({
        orderReference: 'ORD-DISC-FOLIO-01',
        department: 'restaurant',
        guestId: testStay.guestId,
        guestName: testStay.guestName,
        roomNumber: testStay.roomNumber,
        orderSource: 'staff_pos',
        destination: 'room',
        items: [
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 3,
            unitPrice: 28.0,
            totalPrice: 84.0,
          },
        ],
        subtotal,
        discount,
        tax,
        total,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
      });

      const updatedFolio = findFolio(testStay.id);
      expect(updatedFolio).toBeDefined();

      const postedTx = updatedFolio?.transactions.find((tx) => tx.referenceId === order.id);
      expect(postedTx).toBeDefined();
      expect(postedTx?.amount).toBe(87.2); // Debited net total, NOT 100.00
      expect(postedTx?.transactionType).toBe('charge');

      const updatedSummary = calculateFolioSummary(updatedFolio);
      expect(roundToCents(updatedSummary.outstandingBalance - initialOutstanding)).toBe(87.2);
    });
  });

  /* ==========================================================================
     PROBE 2: KDS Multi-Destination Handling & Status Lifecycle Validations
     ========================================================================== */
  describe('Probe 2: KDS Multi-Destination Handling & Status Lifecycle Validations', () => {
    it('2.1 should support and preserve all multi-destination types (room, table, pickup, lounge_seat, bar)', () => {
      const store = getStore();
      const destinations: { dest: DiningDestination; room?: string; table?: string }[] = [
        { dest: 'room', room: '101' },
        { dest: 'table', table: 'T-5' },
        { dest: 'pickup' },
        { dest: 'lounge_seat', table: 'B-3' },
        { dest: 'bar', table: 'Bar-Main' },
      ];

      destinations.forEach((config, idx) => {
        const order = store.createOrder({
          orderReference: `ORD-DEST-${idx + 1}`,
          department: idx % 2 === 0 ? 'restaurant' : 'lounge',
          guestName: `Guest Dest ${idx + 1}`,
          roomNumber: config.room,
          tableNumber: config.table,
          orderSource: 'guest_app',
          destination: config.dest,
          items: [
            {
              menuItemId: 'rest-003',
              name: 'Truffled Burrata Pugliese',
              quantity: 1,
              unitPrice: 24.0,
              totalPrice: 24.0,
            },
          ],
          subtotal: 24.0,
          discount: 0,
          tax: 2.16,
          total: 26.16,
          paymentMethod: 'credit_card',
          paymentStatus: 'paid',
          status: 'pending',
          isInventoryDeducted: false,
        });

        const retrieved = findOrder(order.id);
        expect(retrieved?.destination).toBe(config.dest);
        if (config.room) expect(retrieved?.roomNumber).toBe(config.room);
        if (config.table) expect(retrieved?.tableNumber).toBe(config.table);
      });
    });

    it('2.2 should execute complete 5-stage sequential lifecycle for restaurant orders with timestamp and audit tracking', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-KDS-REST-01',
        department: 'restaurant',
        guestName: 'KDS Lifecycle Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-2',
        items: [
          {
            menuItemId: 'rest-004',
            name: 'Wagyu Beef Carpaccio',
            quantity: 1,
            unitPrice: 32.0,
            totalPrice: 32.0,
          },
        ],
        subtotal: 32.0,
        discount: 0,
        tax: 2.88,
        total: 34.88,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      const stages: OrderPreparationStatus[] = ['accepted', 'preparing', 'ready', 'delivered'];

      stages.forEach((stage) => {
        store.updateOrderStatus(order.id, 'restaurant', stage);
        const current = findOrder(order.id, 'restaurant');
        expect(current?.status).toBe(stage);

        // Verify audit log captured transition
        const latestAudit = getStore().auditLogs.find(
          (a) => a.action === 'ORDER_STATUS_CHANGED' && a.targetId === order.id && a.details.includes(stage)
        );
        expect(latestAudit).toBeDefined();

        // Notification triggered at 'ready'
        if (stage === 'ready') {
          const readyNotification = getStore().notifications.find(
            (n) => n.type === 'order_ready' && n.message.includes(order.id)
          );
          expect(readyNotification).toBeDefined();
        }
      });
    });

    it('2.3 should execute complete 5-stage sequential lifecycle for lounge orders (served status)', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-KDS-LNG-01',
        department: 'lounge',
        guestName: 'Lounge Guest',
        orderSource: 'staff_pos',
        destination: 'lounge_seat',
        tableNumber: 'B-1',
        items: [
          {
            menuItemId: 'lng-001',
            name: 'The Grand Paramount Smoked Old Fashioned',
            quantity: 2,
            unitPrice: 26.0,
            totalPrice: 52.0,
          },
        ],
        subtotal: 52.0,
        discount: 0,
        tax: 4.68,
        total: 56.68,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      const loungeStages = ['accepted', 'preparing', 'ready', 'served'];
      loungeStages.forEach((stage) => {
        store.updateOrderStatus(order.id, 'lounge', stage);
        const current = findOrder(order.id, 'lounge');
        expect(current?.status).toBe(stage);
      });
    });

    it('2.4 should handle out-of-order transitions cleanly (pending direct to delivered)', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-KDS-JUMP-01',
        department: 'restaurant',
        guestName: 'Fast Track Guest',
        orderSource: 'staff_pos',
        destination: 'pickup',
        items: [
          {
            menuItemId: 'rest-003',
            name: 'Truffled Burrata Pugliese',
            quantity: 1,
            unitPrice: 24.0,
            totalPrice: 24.0,
          },
        ],
        subtotal: 24.0,
        discount: 0,
        tax: 2.16,
        total: 26.16,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // Jump directly from pending to delivered
      store.updateOrderStatus(order.id, 'restaurant', 'delivered');

      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.status).toBe('delivered');
      // Must trigger recipe deduction
      expect(updated?.isInventoryDeducted).toBe(true);
    });

    it('2.5 should normalize mixed-case and uppercase status strings (READY, Delivered, SERVED)', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-KDS-CASE-01',
        department: 'restaurant',
        guestName: 'Case Check Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-3',
        items: [
          {
            menuItemId: 'rest-003',
            name: 'Truffled Burrata Pugliese',
            quantity: 1,
            unitPrice: 24.0,
            totalPrice: 24.0,
          },
        ],
        subtotal: 24.0,
        discount: 0,
        tax: 2.16,
        total: 26.16,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      store.updateOrderStatus(order.id, 'restaurant', 'PREPARING');
      expect(findOrder(order.id, 'restaurant')?.status).toBe('preparing');

      store.updateOrderStatus(order.id, 'restaurant', 'Ready');
      expect(findOrder(order.id, 'restaurant')?.status).toBe('ready');

      store.updateOrderStatus(order.id, 'restaurant', 'DELIVERED');
      expect(findOrder(order.id, 'restaurant')?.status).toBe('delivered');
    });

    it('2.6 should allow order cancellation without triggering inventory deductions', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-CANCEL-01',
        department: 'restaurant',
        guestName: 'Cancel Order Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-4',
        items: [
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 2,
            unitPrice: 28.0,
            totalPrice: 56.0,
          },
        ],
        subtotal: 56.0,
        discount: 0,
        tax: 5.04,
        total: 61.04,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // Snapshot inventory before cancellation
      const scallopStockBefore = findInventoryItem('inv-sea-001')?.currentStock || 0;

      // Cancel the order
      store.updateOrderStatus(order.id, 'restaurant', 'cancelled');

      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.status).toBe('cancelled');
      expect(updated?.isInventoryDeducted).toBe(false);

      // Verify no inventory was deducted
      const scallopStockAfter = findInventoryItem('inv-sea-001')?.currentStock || 0;
      expect(scallopStockAfter).toBe(scallopStockBefore);
    });

    it('2.7 should preserve order destination and items immutability across repeated status changes', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-IMMUTABLE-01',
        department: 'restaurant',
        guestId: testStay.guestId,
        guestName: testStay.guestName,
        roomNumber: '101',
        tableNumber: undefined,
        orderSource: 'guest_app',
        destination: 'room',
        items: [
          {
            menuItemId: 'rest-004',
            name: 'Wagyu Beef Carpaccio',
            quantity: 2,
            unitPrice: 32.0,
            totalPrice: 64.0,
          },
        ],
        subtotal: 64.0,
        discount: 0,
        tax: 5.76,
        total: 69.76,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
      });

      store.updateOrderStatus(order.id, 'restaurant', 'accepted');
      store.updateOrderStatus(order.id, 'restaurant', 'preparing');
      store.updateOrderStatus(order.id, 'restaurant', 'ready');

      const finalOrder = findOrder(order.id, 'restaurant');
      expect(finalOrder?.destination).toBe('room');
      expect(finalOrder?.roomNumber).toBe('101');
      expect(finalOrder?.guestName).toBe(testStay.guestName);
      expect(finalOrder?.items.length).toBe(1);
      expect(finalOrder?.items[0].quantity).toBe(2);
      expect(finalOrder?.total).toBe(69.76);
    });
  });

  /* ==========================================================================
     PROBE 3: Lounge Tab Edge Cases & Folio Settlement Boundaries
     ========================================================================== */
  describe('Probe 3: Lounge Tab Edge Cases & Folio Settlement Boundaries', () => {
    it('3.1 should allow opening multiple concurrent tabs for the same guest across different seating locations', () => {
      const store = getStore();

      // Alexander Vance opens Tab 1 at Bar Stool B-1 and Tab 2 at VIP Booth V-1
      const tab1 = store.openLoungeTab('B-1', testStay.guestId, testStay.roomNumber);
      const tab2 = store.openLoungeTab('V-1', testStay.guestId, testStay.roomNumber);

      expect(tab1.id).not.toBe(tab2.id);
      expect(tab1.status).toBe('open');
      expect(tab2.status).toBe('open');

      // Add drink order to Tab 1
      const orderTab1 = store.createOrder({
        orderReference: 'ORD-LNG-T1',
        department: 'lounge',
        guestId: testStay.guestId,
        guestName: testStay.guestName,
        roomNumber: testStay.roomNumber,
        destination: 'lounge_seat',
        orderSource: 'staff_pos',
        items: [
          {
            menuItemId: 'lng-001',
            name: 'The Grand Paramount Smoked Old Fashioned',
            quantity: 2,
            unitPrice: 26.0,
            totalPrice: 52.0,
          },
        ],
        subtotal: 52.0,
        discount: 0,
        tax: 4.68,
        total: 56.68,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      });

      store.addOrderToTab(tab1.id, orderTab1);

      const updatedTab1 = findLoungeTab(tab1.id);
      const updatedTab2 = findLoungeTab(tab2.id);

      expect(updatedTab1?.orders.length).toBe(1);
      expect(updatedTab1?.totalAmount).toBe(56.68);
      expect(updatedTab2?.orders.length).toBe(0);
      expect(updatedTab2?.totalAmount).toBe(0.0);

      // Settle Tab 1; Tab 2 remains open
      store.settleLoungeTab(tab1.id, 'credit_card');
      expect(findLoungeTab(tab1.id)?.status).toBe('settled');
      expect(findLoungeTab(tab2.id)?.status).toBe('open');
    });

    it('3.2 should handle adding complimentary zero-dollar ($0.00) items without corrupting tab balance', () => {
      const store = getStore();
      const tab = store.openLoungeTab('T-2', testStay.guestId, testStay.roomNumber);

      // Add regular cocktail ($26 + tax = $28.34)
      const drinkOrder = store.createOrder({
        orderReference: 'ORD-LNG-DRINK',
        department: 'lounge',
        guestName: testStay.guestName,
        destination: 'lounge_seat',
        orderSource: 'staff_pos',
        items: [
          {
            menuItemId: 'lng-001',
            name: 'The Grand Paramount Smoked Old Fashioned',
            quantity: 1,
            unitPrice: 26.0,
            totalPrice: 26.0,
          },
        ],
        subtotal: 26.0,
        discount: 0,
        tax: 2.34,
        total: 28.34,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      });
      store.addOrderToTab(tab.id, drinkOrder);

      // Add complimentary bar nuts ($0.00)
      const compOrder = store.createOrder({
        orderReference: 'ORD-LNG-COMP',
        department: 'lounge',
        guestName: testStay.guestName,
        destination: 'lounge_seat',
        orderSource: 'staff_pos',
        items: [
          {
            menuItemId: 'lng-comp-01',
            name: 'Complimentary Truffle Almonds',
            quantity: 1,
            unitPrice: 0.0,
            totalPrice: 0.0,
          },
        ],
        subtotal: 0.0,
        discount: 0,
        tax: 0.0,
        total: 0.0,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      });
      store.addOrderToTab(tab.id, compOrder);

      const updatedTab = findLoungeTab(tab.id);
      expect(updatedTab?.orders.length).toBe(2);
      expect(updatedTab?.totalAmount).toBe(28.34);
      expect(Number.isNaN(updatedTab?.totalAmount)).toBe(false);
    });

    it('3.3 should accumulate multi-round orders on open tab maintaining exact penny rounding', () => {
      const store = getStore();
      const tab = store.openLoungeTab('VIP-1', testStay.guestId, testStay.roomNumber);

      const roundTotals = [45.5, 33.25, 18.75]; // Sum: 97.50
      roundTotals.forEach((total, idx) => {
        const order = store.createOrder({
          orderReference: `ORD-ROUND-${idx + 1}`,
          department: 'lounge',
          guestName: testStay.guestName,
          destination: 'lounge_seat',
          orderSource: 'staff_pos',
          items: [
            {
              menuItemId: 'lng-002',
              name: 'Royal Truffle Martini',
              quantity: 1,
              unitPrice: total,
              totalPrice: total,
            },
          ],
          subtotal: total,
          discount: 0,
          tax: 0,
          total,
          paymentMethod: 'charged_to_room',
          paymentStatus: 'pending',
          status: 'pending',
          isInventoryDeducted: false,
        });
        store.addOrderToTab(tab.id, order);
      });

      const updatedTab = findLoungeTab(tab.id);
      expect(updatedTab?.orders.length).toBe(3);
      expect(updatedTab?.totalAmount).toBe(97.5);
    });

    it('3.4 should transfer large multi-round tab to room folio as a single consolidated debit transaction', () => {
      const store = getStore();
      const initialSummary = calculateFolioSummary(findFolio(testStay.id));
      const initialBalance = initialSummary.outstandingBalance;

      const tab = store.openLoungeTab('B-4', testStay.guestId, testStay.roomNumber);

      // Add 2 rounds: $54.50 and $45.50 -> Total $100.00
      [54.5, 45.5].forEach((total, idx) => {
        const order = store.createOrder({
          orderReference: `ORD-TAB-MULTI-${idx + 1}`,
          department: 'lounge',
          guestName: testStay.guestName,
          destination: 'lounge_seat',
          orderSource: 'staff_pos',
          items: [
            {
              menuItemId: 'lng-001',
              name: 'Drink',
              quantity: 1,
              unitPrice: total,
              totalPrice: total,
            },
          ],
          subtotal: total,
          discount: 0,
          tax: 0,
          total,
          paymentMethod: 'charged_to_room',
          paymentStatus: 'pending',
          status: 'pending',
          isInventoryDeducted: false,
        });
        store.addOrderToTab(tab.id, order);
      });

      expect(findLoungeTab(tab.id)?.totalAmount).toBe(100.0);

      // Settle tab by charging to room
      store.settleLoungeTab(tab.id, 'charged_to_room');

      const settledTab = findLoungeTab(tab.id);
      expect(settledTab?.status).toBe('settled');
      expect(settledTab?.paymentMethod).toBe('charged_to_room');

      // Verify folio transaction
      const folio = findFolio(testStay.id);
      expect(folio).toBeDefined();

      const tabTx = folio?.transactions.find((tx) => tx.referenceId === tab.id);
      expect(tabTx).toBeDefined();
      expect(tabTx?.amount).toBe(100.0);
      expect(tabTx?.department).toBe('lounge');
      expect(tabTx?.description).toContain('B-4');
      expect(tabTx?.description).toContain('2 orders');

      const updatedSummary = calculateFolioSummary(folio);
      expect(roundToCents(updatedSummary.outstandingBalance - initialBalance)).toBe(100.0);
    });

    it('3.5 should document behavior when stay checks out while an open lounge tab remains un-transferred', () => {
      const store = getStore();
      const tab = store.openLoungeTab('B-5', testStay.guestId, testStay.roomNumber);

      const order = store.createOrder({
        orderReference: 'ORD-UNTRANSFERRED-01',
        department: 'lounge',
        guestName: testStay.guestName,
        destination: 'lounge_seat',
        orderSource: 'staff_pos',
        items: [
          {
            menuItemId: 'lng-001',
            name: 'The Grand Paramount Smoked Old Fashioned',
            quantity: 1,
            unitPrice: 26.0,
            totalPrice: 26.0,
          },
        ],
        subtotal: 26.0,
        discount: 0,
        tax: 2.34,
        total: 28.34,
        paymentMethod: 'cash',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      });
      store.addOrderToTab(tab.id, order);

      expect(findLoungeTab(tab.id)?.status).toBe('open');

      // Guest checks out from front desk
      const { folio: closedFolio } = store.checkOutGuest(testStay.id, 'credit_card');
      expect(closedFolio.status).toBe('closed');

      // The un-transferred lounge tab remains open in lounge
      const tabAfterCheckout = findLoungeTab(tab.id);
      expect(tabAfterCheckout?.status).toBe('open');

      // Staff settles the tab directly via credit card at the bar
      store.settleLoungeTab(tab.id, 'credit_card');
      expect(findLoungeTab(tab.id)?.status).toBe('settled');
      expect(findLoungeTab(tab.id)?.paymentMethod).toBe('credit_card');

      // Verified: direct settlement at bar never corrupts the already-closed stay folio
      const finalFolio = findFolio(testStay.id);
      const tabInFolio = finalFolio?.transactions.find((tx) => tx.referenceId === tab.id);
      expect(tabInFolio).toBeUndefined();
    });

    it('3.6 should cleanly settle an empty ($0.00) lounge tab without creating phantom charges', () => {
      const store = getStore();
      const tab = store.openLoungeTab('T-Empty', testStay.guestId, testStay.roomNumber);
      expect(tab.totalAmount).toBe(0.0);

      store.settleLoungeTab(tab.id, 'charged_to_room');
      expect(findLoungeTab(tab.id)?.status).toBe('settled');

      // Guard `tab.totalAmount > 0` prevents posting unnecessary 0-dollar charge
      const folio = findFolio(testStay.id);
      const phantomTx = folio?.transactions.find((tx) => tx.referenceId === tab.id);
      expect(phantomTx).toBeUndefined();
    });
  });

  /* ==========================================================================
     PROBE 4: Inventory Depletion Races, Boundary Limits & Movement Audits
     ========================================================================== */
  describe('Probe 4: Inventory Depletion Races, Boundary Limits & Movement Audits', () => {
    it('4.1 should clamp stock to 0 when ordering against zero-stock inventory without negative drift', () => {
      const store = getStore();

      // Zero out French Normandy Butter (inv-dairy-001)
      store.adjustStock('inv-dairy-001', 0, 'Deplete stock to exactly 0 for boundary test');
      expect(findInventoryItem('inv-dairy-001')?.currentStock).toBe(0);

      // Place and complete order requiring French Normandy Butter (Scallops: 0.03 kg)
      const order = store.createOrder({
        orderReference: 'ORD-ZERO-STOCK-01',
        department: 'restaurant',
        guestName: 'Zero Stock Tester',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-1',
        items: [
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 1,
            unitPrice: 28.0,
            totalPrice: 28.0,
          },
        ],
        subtotal: 28.0,
        discount: 0,
        tax: 2.52,
        total: 30.52,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // Advance to delivered to trigger deduction
      store.updateOrderStatus(order.id, 'restaurant', 'delivered');

      // Assert stock clamped to 0 and NOT negative
      const butterItem = findInventoryItem('inv-dairy-001');
      expect(butterItem?.currentStock).toBe(0);
      expect(butterItem?.currentStock).toBeGreaterThanOrEqual(0);

      // Movement recorded with balanceAfter = 0
      const movement = getStore().inventoryMovements.find(
        (m) => m.referenceId === order.id && m.inventoryItemId === 'inv-dairy-001'
      );
      expect(movement).toBeDefined();
      expect(movement?.balanceAfter).toBe(0);
      expect(movement?.quantityChange).toBe(-0.03);

      // Low stock notification triggered
      assertLowStockAlert('inv-dairy-001');
    });

    it('4.2 should maintain 3-decimal floating point precision for fractional recipe ingredients', () => {
      const store = getStore();

      // Bourbon Whiskey Reserve (inv-spi-001): 0.06 L per cocktail
      const initialBourbonStock = findInventoryItem('inv-spi-001')?.currentStock || 10;

      // Order 7 Old Fashioned cocktails -> 7 * 0.06 L = 0.420 L
      const order = store.createOrder({
        orderReference: 'ORD-FRAC-INV-01',
        department: 'lounge',
        guestName: 'Bourbon Connoisseur',
        orderSource: 'staff_pos',
        destination: 'bar',
        items: [
          {
            menuItemId: 'lng-001',
            name: 'The Grand Paramount Smoked Old Fashioned',
            quantity: 7,
            unitPrice: 26.0,
            totalPrice: 182.0,
          },
        ],
        subtotal: 182.0,
        discount: 0,
        tax: 16.38,
        total: 198.38,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      store.updateOrderStatus(order.id, 'lounge', 'served');

      const expectedStock = Math.round((initialBourbonStock - 0.42) * 1000) / 1000;
      const updatedItem = findInventoryItem('inv-spi-001');
      expect(updatedItem?.currentStock).toBe(expectedStock);

      // Verify movement recorded exact -0.420 L
      const bourbonMovement = getStore().inventoryMovements.find(
        (m) => m.referenceId === order.id && m.inventoryItemId === 'inv-spi-001'
      );
      expect(bourbonMovement?.quantityChange).toBe(-0.42);
      expect(bourbonMovement?.balanceAfter).toBe(expectedStock);
    });

    it('4.3 should process positive restock and empirically record negative restock behavior', () => {
      const store = getStore();
      const item = findInventoryItem('inv-meat-001'); // A5 Wagyu Beef
      expect(item).toBeDefined();
      const initialStock = item?.currentStock || 14.5;

      // Positive restock
      store.restockItem('inv-meat-001', 10.0, 140.0, 'Miyazaki Meats Direct');
      const restockedItem = findInventoryItem('inv-meat-001');
      expect(restockedItem?.currentStock).toBe(initialStock + 10.0);

      // Verify movement logged
      const restockMovement = getStore().inventoryMovements.find(
        (m) => m.inventoryItemId === 'inv-meat-001' && m.type === 'restock' && m.quantityChange === 10.0
      );
      expect(restockMovement).toBeDefined();
      expect(restockMovement?.balanceAfter).toBe(initialStock + 10.0);

      // Negative restock probe (Adversarial check)
      // Empirically testing restockItem with quantity: -5.0
      store.restockItem('inv-meat-001', -5.0, 140.0, 'Correction Supplier');
      const afterNegative = findInventoryItem('inv-meat-001');
      expect(afterNegative?.currentStock).toBe(initialStock + 5.0);
    });

    it('4.4 should clamp stock to 0 when logged wastage exceeds current inventory stock', () => {
      const store = getStore();
      store.adjustStock('inv-meat-003', 4.0, 'Set to 4kg for wastage test');
      expect(findInventoryItem('inv-meat-003')?.currentStock).toBe(4.0);

      // Log wastage of 10kg (exceeds current 4kg)
      store.logWastage('inv-meat-003', 10.0, 'Freezer malfunction spoiled duck breast');

      const itemAfterWastage = findInventoryItem('inv-meat-003');
      expect(itemAfterWastage?.currentStock).toBe(0.0);
      expect(itemAfterWastage?.currentStock).toBeGreaterThanOrEqual(0.0);

      // Verify movement recorded
      const wastageMovement = getStore().inventoryMovements.find(
        (m) => m.inventoryItemId === 'inv-meat-003' && m.type === 'wastage'
      );
      expect(wastageMovement).toBeDefined();
      expect(wastageMovement?.quantityChange).toBe(-10.0);
      expect(wastageMovement?.balanceAfter).toBe(0.0);
    });

    it('4.5 should allow physical stock adjustment directly to 0 and log adjustment diff', () => {
      const store = getStore();
      const initialStock = findInventoryItem('inv-prod-001')?.currentStock || 15.0;

      // Adjust physical count to 0
      store.adjustStock('inv-prod-001', 0, 'Physical inventory stocktake zero count');

      const adjustedItem = findInventoryItem('inv-prod-001');
      expect(adjustedItem?.currentStock).toBe(0);

      const adjMovement = getStore().inventoryMovements.find(
        (m) => m.inventoryItemId === 'inv-prod-001' && m.type === 'adjustment' && m.balanceAfter === 0
      );
      expect(adjMovement).toBeDefined();
      expect(adjMovement?.quantityChange).toBe(-initialStock);
    });

    it('4.6 should deduct cumulatively and accurately when multiple orders consume the same ingredient', () => {
      const store = getStore();
      // Black Truffle Oil (inv-dry-002) is used by Truffled Burrata (0.015 L each)
      store.adjustStock('inv-dry-002', 2.0, 'Set to 2.000 L for dual-order test');

      const order1 = store.createOrder({
        orderReference: 'ORD-MULTI-DEP-01',
        department: 'restaurant',
        guestName: 'Guest 1',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-1',
        items: [
          {
            menuItemId: 'rest-003',
            name: 'Truffled Burrata Pugliese',
            quantity: 4, // 4 * 0.015 = 0.060 L
            unitPrice: 24.0,
            totalPrice: 96.0,
          },
        ],
        subtotal: 96.0,
        discount: 0,
        tax: 8.64,
        total: 104.64,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      const order2 = store.createOrder({
        orderReference: 'ORD-MULTI-DEP-02',
        department: 'restaurant',
        guestName: 'Guest 2',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-2',
        items: [
          {
            menuItemId: 'rest-003',
            name: 'Truffled Burrata Pugliese',
            quantity: 6, // 6 * 0.015 = 0.090 L
            unitPrice: 24.0,
            totalPrice: 144.0,
          },
        ],
        subtotal: 144.0,
        discount: 0,
        tax: 12.96,
        total: 156.96,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // Deduct order 1 (0.060 L) -> 2.000 - 0.060 = 1.940 L
      store.updateOrderStatus(order1.id, 'restaurant', 'ready');
      expect(findInventoryItem('inv-dry-002')?.currentStock).toBe(1.94);

      // Deduct order 2 (0.090 L) -> 1.940 - 0.090 = 1.850 L
      store.updateOrderStatus(order2.id, 'restaurant', 'ready');
      expect(findInventoryItem('inv-dry-002')?.currentStock).toBe(1.85);
    });
  });

  /* ==========================================================================
     PROBE 5: Recipe Deduction Idempotency & Duplicate Prevention
     ========================================================================== */
  describe('Probe 5: Recipe Deduction Idempotency & Duplicate Prevention', () => {
    it('5.1 should not double-deduct inventory on rapid repeated status updates (ready -> delivered -> delivered)', () => {
      const store = getStore();
      const initialStock = findInventoryItem('inv-meat-001')?.currentStock || 14.5;

      const order = store.createOrder({
        orderReference: 'ORD-IDEMP-01',
        department: 'restaurant',
        guestName: 'Idempotency Tester',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-6',
        items: [
          {
            menuItemId: 'rest-004',
            name: 'Wagyu Beef Carpaccio',
            quantity: 2, // 2 * 0.1 kg = 0.2 kg A5 Wagyu Beef
            unitPrice: 32.0,
            totalPrice: 64.0,
          },
        ],
        subtotal: 64.0,
        discount: 0,
        tax: 5.76,
        total: 69.76,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // Step 1: Transition to ready (first deduction)
      store.updateOrderStatus(order.id, 'restaurant', 'ready');
      const stockAfterReady = findInventoryItem('inv-meat-001')?.currentStock || 0;
      expect(stockAfterReady).toBe(Math.round((initialStock - 0.2) * 1000) / 1000);
      expect(findOrder(order.id, 'restaurant')?.isInventoryDeducted).toBe(true);

      // Step 2: Transition to delivered (must NOT deduct again)
      store.updateOrderStatus(order.id, 'restaurant', 'delivered');
      const stockAfterDelivered = findInventoryItem('inv-meat-001')?.currentStock || 0;
      expect(stockAfterDelivered).toBe(stockAfterReady);

      // Step 3: Repeated transition to delivered (must NOT deduct again)
      store.updateOrderStatus(order.id, 'restaurant', 'delivered');
      const stockAfterRepeat = findInventoryItem('inv-meat-001')?.currentStock || 0;
      expect(stockAfterRepeat).toBe(stockAfterReady);

      // Verify exactly ONE deduction movement logged for this order for Wagyu beef
      const movements = getStore().inventoryMovements.filter(
        (m) => m.referenceId === order.id && m.inventoryItemId === 'inv-meat-001'
      );
      expect(movements.length).toBe(1);
    });

    it('5.2 should reject multiple consecutive direct calls to deductInventoryForOrder via boolean guard', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-DIRECT-IDEMP-01',
        department: 'restaurant',
        guestName: 'Direct Call Tester',
        orderSource: 'staff_pos',
        destination: 'pickup',
        items: [
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 1,
            unitPrice: 28.0,
            totalPrice: 28.0,
          },
        ],
        subtotal: 28.0,
        discount: 0,
        tax: 2.52,
        total: 30.52,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // Call 1: returns true
      const call1 = store.deductInventoryForOrder(order.id, 'restaurant');
      expect(call1).toBe(true);

      // Calls 2-5: return false
      const call2 = store.deductInventoryForOrder(order.id, 'restaurant');
      const call3 = store.deductInventoryForOrder(order.id, 'restaurant');
      const call4 = store.deductInventoryForOrder(order.id, 'restaurant');
      const call5 = store.deductInventoryForOrder(order.id, 'restaurant');

      expect(call2).toBe(false);
      expect(call3).toBe(false);
      expect(call4).toBe(false);
      expect(call5).toBe(false);
    });

    it('5.3 should preserve isInventoryDeducted across status reversals (ready -> preparing -> ready)', () => {
      const store = getStore();
      const initialStock = findInventoryItem('inv-dairy-002')?.currentStock || 12;

      const order = store.createOrder({
        orderReference: 'ORD-REVERT-IDEMP-01',
        department: 'restaurant',
        guestName: 'Reversion Tester',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-7',
        items: [
          {
            menuItemId: 'rest-003',
            name: 'Truffled Burrata Pugliese',
            quantity: 1, // 1 portion Burrata
            unitPrice: 24.0,
            totalPrice: 24.0,
          },
        ],
        subtotal: 24.0,
        discount: 0,
        tax: 2.16,
        total: 26.16,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // 1. Ready: stock -1
      store.updateOrderStatus(order.id, 'restaurant', 'ready');
      expect(findInventoryItem('inv-dairy-002')?.currentStock).toBe(initialStock - 1);
      expect(findOrder(order.id, 'restaurant')?.isInventoryDeducted).toBe(true);

      // 2. Revert to preparing
      store.updateOrderStatus(order.id, 'restaurant', 'preparing');
      expect(findOrder(order.id, 'restaurant')?.isInventoryDeducted).toBe(true);

      // 3. Move to ready again
      store.updateOrderStatus(order.id, 'restaurant', 'ready');
      expect(findInventoryItem('inv-dairy-002')?.currentStock).toBe(initialStock - 1); // Not deducted again!
    });

    it('5.4 should gracefully handle items with empty recipeIngredients without errors or movements', () => {
      const store = getStore();

      // Custom complimentary item with no ingredients
      const compItem: MenuItem = {
        id: 'menu-no-recipe-01',
        name: 'Sparkling Mineral Water Carafe',
        department: 'restaurant',
        category: 'Beverages',
        description: 'Chilled sparkling water with lemon slice',
        price: 5.0,
        isAvailable: true,
        preparationTimeMinutes: 1,
        recipeIngredients: [],
      };
      store.addMenuItem(compItem);

      const movementsBefore = getStore().inventoryMovements.length;

      const order = store.createOrder({
        orderReference: 'ORD-NO-RECIPE-01',
        department: 'restaurant',
        guestName: 'No Recipe Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-8',
        items: [
          {
            menuItemId: 'menu-no-recipe-01',
            name: 'Sparkling Mineral Water Carafe',
            quantity: 3,
            unitPrice: 5.0,
            totalPrice: 15.0,
          },
        ],
        subtotal: 15.0,
        discount: 0,
        tax: 1.35,
        total: 16.35,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      const result = store.deductInventoryForOrder(order.id, 'restaurant');
      expect(result).toBe(true);
      expect(findOrder(order.id, 'restaurant')?.isInventoryDeducted).toBe(true);

      // No new inventory movements created
      expect(getStore().inventoryMovements.length).toBe(movementsBefore);
    });

    it('5.5 should handle orders with unmatched or nonexistent menu item IDs without throwing errors', () => {
      const store = getStore();
      const order = store.createOrder({
        orderReference: 'ORD-UNKNOWN-ITEM-01',
        department: 'restaurant',
        guestName: 'Unknown Item Guest',
        orderSource: 'staff_pos',
        destination: 'pickup',
        items: [
          {
            menuItemId: 'non-existent-menu-id-999',
            name: 'Alien Mystery Delicacy',
            quantity: 1,
            unitPrice: 50.0,
            totalPrice: 50.0,
          },
        ],
        subtotal: 50.0,
        discount: 0,
        tax: 4.5,
        total: 54.5,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(() => {
        const result = store.deductInventoryForOrder(order.id, 'restaurant');
        expect(result).toBe(true);
      }).not.toThrow();

      expect(findOrder(order.id, 'restaurant')?.isInventoryDeducted).toBe(true);
    });
  });
});
