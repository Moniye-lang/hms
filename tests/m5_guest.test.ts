/**
 * Automated Unit & Integration Tests for Milestone 5:
 * Mobile-First Guest Web Application (Features 22, 23, 24, 25)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import { calculateFolioSummary, roundToCents } from '@/lib/ledgerCalculations';
import { isValidAccessCode } from '@/lib/accessCode';
import type {
  FoodAndBeverageOrder,
  LedgerTransaction,
  OrderPreparationStatus,
  DiningDestination,
} from '@/store/types';

describe('Milestone 5: Mobile-First Guest Web Application', () => {
  beforeEach(() => {
    useHotelStore.getState().resetDemoData();
  });

  // =========================================================================
  // Feature 22: Guest Portal Shell, Dashboard & Access Code
  // =========================================================================
  describe('Feature 22: Guest Portal Shell & Active Stay Dashboard', () => {
    it('retrieves active stay and verified profile for resident guest Alexander Vance', () => {
      const store = useHotelStore.getState();
      const activeStays = store.activeStays;

      const vanceStay = activeStays.find(
        (s) => s.status === 'active' && (s.guestName.includes('Vance') || s.roomNumber === '204')
      );

      expect(vanceStay).toBeDefined();
      expect(vanceStay?.guestName).toBe('Alexander Vance');
      expect(vanceStay?.roomNumber).toBe('204');
      expect(vanceStay?.status).toBe('active');
      expect(vanceStay?.accessCode).toBe('H7K4P9');
      expect(vanceStay?.accessCodeStatus).toBe('ACTIVE');
    });

    it('validates 6-character alternating keyless access code format (LNLNLN)', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204');
      const code = vanceStay?.accessCode;

      expect(code).toBeDefined();
      expect(typeof code).toBe('string');
      expect(code).toHaveLength(6);

      // Conforms to alternating Letter-Number-Letter-Number-Letter-Number
      expect(isValidAccessCode(code)).toBe(true);
      expect(isValidAccessCode('H7K4P9')).toBe(true);

      // Rejects invalid codes
      expect(isValidAccessCode('123456')).toBe(false);
      expect(isValidAccessCode('ABCDEF')).toBe(false);
      expect(isValidAccessCode('H7K4P')).toBe(false);
      expect(isValidAccessCode('H7K4P99')).toBe(false);
      expect(isValidAccessCode('')).toBe(false);
      expect(isValidAccessCode(null)).toBe(false);
    });

    it('calculates running folio balance snapshot correctly on dashboard initialization', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204');
      const stayId = vanceStay!.id;

      const summary = store.getFolioSummary(stayId);

      expect(summary.totalCharges).toBeGreaterThan(0);
      expect(summary.totalPayments).toBeGreaterThan(0);
      expect(summary.outstandingBalance).toBe(
        roundToCents(summary.totalCharges - summary.totalPayments - summary.refunds)
      );
      expect(summary.outstandingBalance).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // Feature 23: Guest In-Room Dining & Lounge Ordering
  // =========================================================================
  describe('Feature 23: Guest Dining & Lounge Ordering', () => {
    it('creates in-room dining order with Room delivery and posts charge to stay folio when charged to room', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204')!;
      const stayId = vanceStay.id;

      const initialSummary = store.getFolioSummary(stayId);
      const initialTxCount = store.folios[stayId].transactions.length;

      const orderRef = `ORD-RES-TEST-${Date.now()}`;
      const subtotal = 85.0;
      const tax = roundToCents(subtotal * 0.085);
      const total = roundToCents(subtotal + tax);

      const newOrder = store.createOrder({
        orderReference: orderRef,
        department: 'restaurant',
        guestId: vanceStay.guestId,
        guestName: vanceStay.guestName,
        roomNumber: '204',
        orderSource: 'guest_app',
        destination: 'room',
        items: [
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 2,
            unitPrice: 28.0,
            totalPrice: 56.0,
          },
          {
            menuItemId: 'rest-002',
            name: 'Charred Spanish Octopus',
            quantity: 1,
            unitPrice: 29.0,
            totalPrice: 29.0,
          },
        ],
        subtotal,
        tax,
        discount: 0,
        total,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
        specialInstructions: 'Extra lemon slices on side',
      });

      expect(newOrder.id).toBeDefined();
      expect(newOrder.status).toBe('pending');
      expect(newOrder.orderReference).toBe(orderRef);
      expect(newOrder.destination).toBe('room');

      // Order should appear in restaurantOrders
      const updatedOrders = useHotelStore.getState().restaurantOrders;
      expect(updatedOrders.some((o) => o.orderReference === orderRef)).toBe(true);

      // Folio ledger should have received exactly one debit charge
      const updatedFolio = useHotelStore.getState().folios[stayId];
      expect(updatedFolio.transactions.length).toBe(initialTxCount + 1);

      const latestTx = updatedFolio.transactions[updatedFolio.transactions.length - 1];
      expect(latestTx.department).toBe('restaurant');
      expect(latestTx.amount).toBe(total);
      expect(latestTx.transactionType).toBe('charge');
      expect(latestTx.paymentMethod).toBe('charged_to_room');

      // Folio outstanding balance should have increased by the exact order total
      const updatedSummary = useHotelStore.getState().getFolioSummary(stayId);
      expect(updatedSummary.outstandingBalance).toBe(
        roundToCents(initialSummary.outstandingBalance + total)
      );
    });

    it('creates direct instant card order and DOES NOT post charge to stay folio (anti-double-counting)', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204')!;
      const stayId = vanceStay.id;

      const initialSummary = store.getFolioSummary(stayId);
      const initialTxCount = store.folios[stayId].transactions.length;

      const orderRef = `ORD-RES-INSTANT-${Date.now()}`;
      const subtotal = 45.0;
      const tax = roundToCents(subtotal * 0.085);
      const total = roundToCents(subtotal + tax);

      const newOrder = store.createOrder({
        orderReference: orderRef,
        department: 'restaurant',
        guestId: vanceStay.guestId,
        guestName: vanceStay.guestName,
        roomNumber: '204',
        orderSource: 'guest_app',
        destination: 'table',
        tableNumber: 'Table 5',
        items: [
          {
            menuItemId: 'rest-009',
            name: 'Pan-Roasted Atlantic Halibut',
            quantity: 1,
            unitPrice: 45.0,
            totalPrice: 45.0,
          },
        ],
        subtotal,
        tax,
        discount: 0,
        total,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(newOrder.paymentMethod).toBe('credit_card');
      expect(newOrder.paymentStatus).toBe('paid');

      // Folio ledger must remain UNCHANGED
      const updatedFolio = useHotelStore.getState().folios[stayId];
      expect(updatedFolio.transactions.length).toBe(initialTxCount);

      const updatedSummary = useHotelStore.getState().getFolioSummary(stayId);
      expect(updatedSummary.outstandingBalance).toBe(initialSummary.outstandingBalance);
    });

    it('creates lounge cocktail order and handles lounge destination choices', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204')!;

      const orderRef = `ORD-LNG-TEST-${Date.now()}`;
      const subtotal = 54.0;
      const tax = roundToCents(subtotal * 0.085);
      const total = roundToCents(subtotal + tax);

      const newLoungeOrder = store.createOrder({
        orderReference: orderRef,
        department: 'lounge',
        guestId: vanceStay.guestId,
        guestName: vanceStay.guestName,
        roomNumber: '204',
        orderSource: 'guest_app',
        destination: 'lounge_seat',
        tableNumber: 'VIP Booth 2',
        items: [
          {
            menuItemId: 'lng-001',
            name: 'The Grand Paramount Smoked Old Fashioned',
            quantity: 1,
            unitPrice: 26.0,
            totalPrice: 26.0,
          },
          {
            menuItemId: 'lng-002',
            name: 'Royal Truffle Martini',
            quantity: 1,
            unitPrice: 28.0,
            totalPrice: 28.0,
          },
        ],
        subtotal,
        tax,
        discount: 0,
        total,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
        specialInstructions: 'Tableside smoke service',
      });

      expect(newLoungeOrder.department).toBe('lounge');
      expect(newLoungeOrder.destination).toBe('lounge_seat');

      const loungeOrders = useHotelStore.getState().loungeOrders;
      expect(loungeOrders.some((o) => o.orderReference === orderRef)).toBe(true);
    });
  });

  // =========================================================================
  // Feature 24: Real-Time 5-Stage Order Tracking Stepper
  // =========================================================================
  describe('Feature 24: Guest Order Tracking Stepper', () => {
    it('progresses through all 5 sequential stages from pending to delivered', () => {
      const store = useHotelStore.getState();
      const orderRef = `ORD-TRACK-${Date.now()}`;

      const order = store.createOrder({
        orderReference: orderRef,
        department: 'restaurant',
        guestName: 'Alexander Vance',
        roomNumber: '204',
        orderSource: 'guest_app',
        destination: 'room',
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
        tax: 2.38,
        discount: 0,
        total: 30.38,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(order.status).toBe('pending');

      // Stage 2: Accepted
      store.updateOrderStatus(order.id, 'restaurant', 'accepted');
      let currentOrder = useHotelStore
        .getState()
        .restaurantOrders.find((o) => o.id === order.id);
      expect(currentOrder?.status).toBe('accepted');

      // Stage 3: Preparing
      store.updateOrderStatus(order.id, 'restaurant', 'preparing');
      currentOrder = useHotelStore
        .getState()
        .restaurantOrders.find((o) => o.id === order.id);
      expect(currentOrder?.status).toBe('preparing');

      // Stage 4: Ready
      store.updateOrderStatus(order.id, 'restaurant', 'ready');
      currentOrder = useHotelStore
        .getState()
        .restaurantOrders.find((o) => o.id === order.id);
      expect(currentOrder?.status).toBe('ready');

      // Stage 5: Delivered
      store.updateOrderStatus(order.id, 'restaurant', 'delivered');
      currentOrder = useHotelStore
        .getState()
        .restaurantOrders.find((o) => o.id === order.id);
      expect(currentOrder?.status).toBe('delivered');
    });

    it('syncs lounge order stage transitions in real-time', () => {
      const store = useHotelStore.getState();
      const orderRef = `ORD-LNG-SYNC-${Date.now()}`;

      const order = store.createOrder({
        orderReference: orderRef,
        department: 'lounge',
        guestName: 'Alexander Vance',
        roomNumber: '204',
        orderSource: 'guest_app',
        destination: 'room',
        items: [
          {
            menuItemId: 'lng-003',
            name: 'Ivory & Gold Espresso Martini',
            quantity: 1,
            unitPrice: 24.0,
            totalPrice: 24.0,
          },
        ],
        subtotal: 24.0,
        tax: 2.04,
        discount: 0,
        total: 26.04,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      store.updateOrderStatus(order.id, 'lounge', 'served');

      const updated = useHotelStore
        .getState()
        .loungeOrders.find((o) => o.id === order.id);
      expect(updated?.status).toBe('served');
    });
  });

  // =========================================================================
  // Feature 25: Stay Folio & In-Portal Balance Settlement
  // =========================================================================
  describe('Feature 25: Guest Stay Folio & Balance Settlement', () => {
    it('verifies the authoritative ledger formula: Outstanding Balance = Net Charges - Net Payments', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204')!;
      const folio = store.folios[vanceStay.id];

      const summary = calculateFolioSummary(folio);

      // Verify non-zero sub-totals from seed data
      expect(summary.accommodationCharges).toBeGreaterThan(0);
      expect(summary.totalCharges).toBeGreaterThan(0);
      expect(summary.totalPayments).toBeGreaterThan(0);

      // Invariant check: Outstanding Balance = Total Charges - Total Payments - Refunds
      const expectedBalance = roundToCents(
        summary.totalCharges - summary.totalPayments - summary.refunds
      );
      expect(summary.outstandingBalance).toBe(expectedBalance);
    });

    it('settles outstanding balance via in-portal payment simulation and brings balance to $0.00', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204')!;
      const stayId = vanceStay.id;

      const initialSummary = store.getFolioSummary(stayId);
      const balanceToPay = initialSummary.outstandingBalance;
      expect(balanceToPay).toBeGreaterThan(0);

      // Post in-portal payment transaction for exact outstanding balance
      const paymentTx = store.postLedgerTransaction(stayId, {
        stayId,
        folioId: vanceStay.folioId,
        department: 'front_desk',
        description: 'Guest App In-Portal Settlement (Visa VIP)',
        amount: balanceToPay,
        transactionType: 'payment',
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        referenceId: 'PAY-GUEST-001',
      });

      expect(paymentTx.id).toBeDefined();
      expect(paymentTx.amount).toBe(balanceToPay);
      expect(paymentTx.transactionType).toBe('payment');

      // Verify new summary
      const finalSummary = store.getFolioSummary(stayId);
      expect(finalSummary.totalPayments).toBe(
        roundToCents(initialSummary.totalPayments + balanceToPay)
      );
      expect(finalSummary.outstandingBalance).toBe(0);
    });

    it('supports partial in-portal payment and computes correct residual balance', () => {
      const store = useHotelStore.getState();
      const vanceStay = store.activeStays.find((s) => s.roomNumber === '204')!;
      const stayId = vanceStay.id;

      const initialSummary = store.getFolioSummary(stayId);
      const partialPayment = 500.0;

      store.postLedgerTransaction(stayId, {
        stayId,
        folioId: vanceStay.folioId,
        department: 'front_desk',
        description: 'Partial In-Portal Credit Card Payment',
        amount: partialPayment,
        transactionType: 'payment',
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
      });

      const updatedSummary = store.getFolioSummary(stayId);
      expect(updatedSummary.outstandingBalance).toBe(
        roundToCents(initialSummary.outstandingBalance - partialPayment)
      );
    });
  });
});
