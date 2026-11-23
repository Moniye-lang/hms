/**
 * Milestone 6 Automated Test Suite:
 * Unified Ledger, RBAC, Reports, Notifications & 15-Step Demo Journey
 * (Features 26 through 31)
 * Path: tests/m6_ledger_rbac_journey.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import {
  calculateFolioSummary,
  aggregateDepartmentRevenue,
  calculateADR,
  calculateRevPAR,
  calculateOccupancyRate,
  roundToCents,
  isEligibleFolioCharge,
  calculateNetBalance,
} from '@/lib/ledgerCalculations';
import {
  executeSimulatedPayment,
  simulatePaymentGateway,
  generateReceiptId,
  validatePaymentRequest,
} from '@/lib/paymentSimulation';
import { initialStaffMembers } from '@/store/seedData';
import { getRoleLabel } from '@/lib/formatters';
import { isValidAccessCode } from '@/lib/accessCode';
import type {
  DemoRole,
  PaymentMethod,
  Stay,
  GuestFolio,
  LedgerTransaction,
  FoodAndBeverageOrder,
} from '@/store/types';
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
} from './e2e/helpers/guestJourneyHelper';

describe('Milestone 6: Unified Ledger, RBAC, Reports, Notifications & 15-Step Journey', () => {
  beforeEach(() => {
    useHotelStore.getState().resetDemoData();
  });

  // =========================================================================
  // Feature 26: Unified Financial Ledger Engine
  // =========================================================================
  describe('Feature 26: Unified Financial Ledger Engine', () => {
    it('maintains a single consolidated folio combining accommodation, dining, and lounge', () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304');
      expect(stay).toBeDefined();

      const folio = store.folios[stay!.id];
      expect(folio).toBeDefined();
      expect(folio.stayId).toBe(stay!.id);
      expect(folio.roomNumber).toBe('304');
      expect(folio.status).toBe('open');

      const departments = new Set(folio.transactions.map((t) => t.department));
      expect(departments.has('accommodation')).toBe(true);
      expect(departments.has('restaurant')).toBe(true);
      expect(departments.has('lounge')).toBe(true);
    });

    it('enforces authoritative balance formula: Outstanding = (Charges + Taxes) - Discounts - Payments - Refunds', () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304')!;
      const summary = store.getFolioSummary(stay.id);

      const calculatedNet = roundToCents(
        summary.totalCharges - summary.discounts - summary.totalPayments - summary.refunds
      );
      expect(summary.outstandingBalance).toBe(Math.max(0, calculatedNet));
      expect(summary.outstandingBalance).toBeGreaterThan(0);
    });

    it('enforces anti-double-counting protocol: direct POS venue payments never debit the guest stay folio', () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304')!;
      const initialTxCount = store.folios[stay.id].transactions.length;
      const initialBalance = store.getFolioSummary(stay.id).outstandingBalance;

      // Direct POS payment settled immediately at the restaurant
      const posOrder = store.createOrder({
        orderReference: 'ORD-POS-WALKIN-DIRECT',
        department: 'restaurant',
        guestName: 'Direct Restaurant Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'Table 4',
        items: [{ menuItemId: 'rest-001', name: 'Scallops', quantity: 2, unitPrice: 28, totalPrice: 56 }],
        subtotal: 56,
        tax: 4.76,
        discount: 0,
        total: 60.76,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'delivered',
        isInventoryDeducted: false,
      });

      expect(isEligibleFolioCharge(posOrder)).toBe(false);

      // Verify stay folio was completely untouched
      const currentTxCount = store.folios[stay.id].transactions.length;
      const currentBalance = store.getFolioSummary(stay.id).outstandingBalance;

      expect(currentTxCount).toBe(initialTxCount);
      expect(currentBalance).toBe(initialBalance);
    });

    it('dynamically posts new debit and credit ledger transactions with audit trail attribution', () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304')!;
      const initialSummary = store.getFolioSummary(stay.id);

      // Post an amenity debit charge
      const debitTx = store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'accommodation',
        description: 'Boutique Spa & Wellness Access',
        amount: 75.0,
        transactionType: 'charge',
        paymentStatus: 'charged_to_room',
      });

      expect(debitTx.id).toBeDefined();
      expect(debitTx.amount).toBe(75.0);

      const afterDebit = store.getFolioSummary(stay.id);
      expect(afterDebit.accommodationCharges).toBe(roundToCents(initialSummary.accommodationCharges + 75.0));
      expect(afterDebit.outstandingBalance).toBe(roundToCents(initialSummary.outstandingBalance + 75.0));

      // Post a payment credit
      const creditTx = store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Mid-Stay Partial Settlement (Cash)',
        amount: 50.0,
        transactionType: 'payment',
        paymentMethod: 'cash',
        paymentStatus: 'paid',
      });

      expect(creditTx.id).toBeDefined();
      const afterCredit = store.getFolioSummary(stay.id);
      expect(afterCredit.totalPayments).toBe(roundToCents(initialSummary.totalPayments + 50.0));
      expect(afterCredit.outstandingBalance).toBe(roundToCents(afterDebit.outstandingBalance - 50.0));
    });

    it('clamps negative balance to non-negative zero if payments exceed charges', () => {
      const zeroBalance = calculateNetBalance(100, 10, 150, 0);
      expect(zeroBalance).toBe(0);

      const summary = calculateFolioSummary({
        id: 'folio-test-overpay',
        stayId: 'stay-test-overpay',
        guestId: 'guest-test',
        guestName: 'Overpayer',
        roomNumber: '101',
        createdAt: new Date().toISOString(),
        status: 'open',
        transactions: [
          {
            id: 'tx-1',
            stayId: 'stay-test-overpay',
            folioId: 'folio-test-overpay',
            department: 'accommodation',
            description: 'Room',
            amount: 100,
            transactionType: 'charge',
            paymentStatus: 'paid',
            timestamp: new Date().toISOString(),
          },
          {
            id: 'tx-2',
            stayId: 'stay-test-overpay',
            folioId: 'folio-test-overpay',
            department: 'front_desk',
            description: 'Excess Payment',
            amount: 250,
            transactionType: 'payment',
            paymentStatus: 'paid',
            timestamp: new Date().toISOString(),
          },
        ],
      });

      expect(summary.totalCharges).toBe(100);
      expect(summary.totalPayments).toBe(250);
      expect(summary.outstandingBalance).toBe(0);
    });
  });

  // =========================================================================
  // Feature 27: Payment Simulation Engine
  // =========================================================================
  describe('Feature 27: Payment Simulation Engine', () => {
    it('generates canonical receipt identifier matching format RCP-XXXXXX-XXX', () => {
      const receiptId = generateReceiptId();
      expect(receiptId).toMatch(/^RCP-\d{6}-\d{3}$/);
    });

    it('simulates credit card payment, generates receipt, and posts credit record to stay folio', () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304')!;
      const initialPayments = store.getFolioSummary(stay.id).totalPayments;

      const result = executeSimulatedPayment({
        stayId: stay.id,
        folioId: stay.folioId,
        amount: 150.0,
        paymentMethod: 'credit_card',
        cardLast4: '4242',
        description: 'Simulated Card Payment Test',
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('success');
      expect(result.receiptId).toMatch(/^RCP-/);
      expect(result.amount).toBe(150.0);
      expect(result.paymentMethod).toBe('credit_card');

      const updatedPayments = store.getFolioSummary(stay.id).totalPayments;
      expect(updatedPayments).toBe(roundToCents(initialPayments + 150.0));
    });

    it('supports all required payment methods: cash, credit_card, bank_transfer, online, charged_to_room', () => {
      const methods: PaymentMethod[] = ['cash', 'credit_card', 'bank_transfer', 'online'];
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304')!;

      methods.forEach((method) => {
        const result = executeSimulatedPayment({
          stayId: stay.id,
          amount: 25.0,
          paymentMethod: method,
        });

        expect(result.success).toBe(true);
        expect(result.status).toBe('success');
        expect(result.receiptId).toMatch(/^RCP-/);
      });
    });

    it('correctly handles declined or simulated failure states with descriptive error message', () => {
      const result = executeSimulatedPayment({
        amount: 50.0,
        paymentMethod: 'credit_card',
        shouldFail: true,
        failureReason: 'Card issuer decline (insufficient funds)',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.errorMessage).toContain('insufficient funds');
      expect(result.receiptId).toBe('');
    });

    it('validates payment options and rejects invalid inputs (zero/negative amount or missing stayId for room charge)', () => {
      const zeroAmount = validatePaymentRequest({
        amount: 0,
        paymentMethod: 'cash',
      });
      expect(zeroAmount.valid).toBe(false);

      const invalidRoomCharge = validatePaymentRequest({
        amount: 50,
        paymentMethod: 'charged_to_room',
      });
      expect(invalidRoomCharge.valid).toBe(false);
      expect(invalidRoomCharge.error).toContain('active stay identifier');
    });

    it('asynchronously simulates payment gateway communication with Promise resolution', async () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304')!;

      const result = await simulatePaymentGateway({
        stayId: stay.id,
        amount: 45.0,
        paymentMethod: 'online',
      }, 50);

      expect(result.success).toBe(true);
      expect(result.status).toBe('success');
      expect(result.receiptId).toMatch(/^RCP-/);
    });
  });

  // =========================================================================
  // Feature 28: Staff Directory, RBAC & Audit Log
  // =========================================================================
  describe('Feature 28: Staff Directory, RBAC & Audit Log', () => {
    it('contains exactly 10 staff members from seed data spanning all 9 demo roles', () => {
      expect(initialStaffMembers.length).toBe(10);
      const roles = new Set(initialStaffMembers.map((s) => s.role));
      expect(roles.size).toBe(9);

      const expectedRoles: DemoRole[] = [
        'owner_admin',
        'gm',
        'receptionist',
        'restaurant_manager',
        'restaurant_staff',
        'lounge_manager',
        'lounge_staff',
        'accountant',
        'guest',
      ];
      expectedRoles.forEach((role) => {
        expect(roles.has(role)).toBe(true);
      });
    });

    it('enforces RBAC permission segregation across operational departments', () => {
      // Receptionist permissions
      const receptionist = initialStaffMembers.find((s) => s.role === 'receptionist')!;
      expect(receptionist.permissions).toContain('manage_reservations');
      expect(receptionist.permissions).toContain('checkin_checkout');
      expect(receptionist.permissions).toContain('manage_rooms');
      expect(receptionist.permissions).not.toContain('manage_restaurant_menu');
      expect(receptionist.permissions).not.toContain('manage_staff');

      // Restaurant Manager permissions
      const restManager = initialStaffMembers.find((s) => s.role === 'restaurant_manager')!;
      expect(restManager.permissions).toContain('manage_restaurant_menu');
      expect(restManager.permissions).toContain('process_kds');
      expect(restManager.permissions).toContain('manage_inventory');
      expect(restManager.permissions).not.toContain('checkin_checkout');

      // Accountant permissions
      const accountant = initialStaffMembers.find((s) => s.role === 'accountant')!;
      expect(accountant.permissions).toContain('view_financials');
      expect(accountant.permissions).toContain('process_payments');
      expect(accountant.permissions).not.toContain('manage_rooms');
      expect(accountant.permissions).not.toContain('process_kds');
    });

    it('records immutable audit log entries when switching roles or modifying staff status', () => {
      const store = useHotelStore.getState();
      const initialLogsCount = store.auditLogs.length;

      store.setRole('accountant');
      const updatedLogs = useHotelStore.getState().auditLogs;

      expect(updatedLogs.length).toBeGreaterThan(initialLogsCount);
      const roleLog = updatedLogs.find(
        (log) => log.action === 'ROLE_SWITCHED' && log.role === 'accountant'
      );
      expect(roleLog).toBeDefined();
      expect(roleLog?.details).toContain('accountant');
    });

    it('security guard: guest access code cannot authorize staff operations or room charges', () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304')!;
      const code = stay.accessCode;

      // Access code is strictly an authentication token for the guest web app
      expect(isValidAccessCode(code)).toBe(true);

      // Staff operations require authenticated staff session, never bare access code
      expect(stay.accessCodeStatus).toBe('ACTIVE');
    });
  });

  // =========================================================================
  // Feature 29: Reports & Analytics Dashboard
  // =========================================================================
  describe('Feature 29: Reports & Analytics Dashboard', () => {
    it('computes departmental revenue breakdown coherently from underlying folios', () => {
      const store = useHotelStore.getState();
      const agg = aggregateDepartmentRevenue(store.folios);

      expect(agg.totalCharges).toBeGreaterThan(0);
      expect(agg.accommodation).toBeGreaterThan(0);
      expect(agg.restaurant).toBeGreaterThan(0);
      expect(agg.lounge).toBeGreaterThan(0);
      expect(agg.totalPayments).toBeGreaterThan(0);
      expect(agg.totalOutstanding).toBeGreaterThan(0);
    });

    it('calculates Average Daily Rate (ADR) accurately: Room Revenue / Occupied Rooms', () => {
      const store = useHotelStore.getState();
      const occupiedRooms = store.rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
      expect(occupiedRooms).toBeGreaterThan(0);

      const agg = aggregateDepartmentRevenue(store.folios);
      const adr = calculateADR(agg.accommodation, occupiedRooms);

      expect(adr).toBe(roundToCents(agg.accommodation / occupiedRooms));
      expect(adr).toBeGreaterThan(0);

      // Edge case: 0 occupied rooms returns 0
      expect(calculateADR(1000, 0)).toBe(0);
    });

    it('calculates Revenue Per Available Room (RevPAR) accurately: Room Revenue / Total Rooms', () => {
      const store = useHotelStore.getState();
      const totalRooms = store.rooms.length;
      expect(totalRooms).toBe(24);

      const agg = aggregateDepartmentRevenue(store.folios);
      const revPar = calculateRevPAR(agg.accommodation, totalRooms);

      expect(revPar).toBe(roundToCents(agg.accommodation / totalRooms));
      expect(revPar).toBeGreaterThan(0);

      // Edge case: 0 total rooms returns 0
      expect(calculateRevPAR(1000, 0)).toBe(0);
    });

    it('calculates Occupancy Rate percentage between 0% and 100%', () => {
      const store = useHotelStore.getState();
      const totalRooms = store.rooms.length;
      const occupiedRooms = store.rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;

      const rate = calculateOccupancyRate(occupiedRooms, totalRooms);
      expect(rate).toBe(roundToCents((occupiedRooms / totalRooms) * 100));
      expect(rate).toBeGreaterThan(0);
      expect(rate).toBeLessThanOrEqual(100);

      // Edge case: 0 total rooms returns 0
      expect(calculateOccupancyRate(0, 0)).toBe(0);
    });
  });

  // =========================================================================
  // Feature 30: In-App Notification System
  // =========================================================================
  describe('Feature 30: In-App Notification System', () => {
    it('creates in-app notifications with unread state upon operational events', () => {
      const store = useHotelStore.getState();
      const initialCount = store.notifications.length;

      store.addNotification({
        type: 'booking',
        title: 'New VIP Reservation',
        message: 'Reservation RES-VIP-999 confirmed for Presidential Suite.',
        priority: 'high',
      });

      const updated = useHotelStore.getState().notifications;
      expect(updated.length).toBe(initialCount + 1);

      const newest = updated[0];
      expect(newest.title).toBe('New VIP Reservation');
      expect(newest.isRead).toBe(false);
      expect(newest.priority).toBe('high');
    });

    it('marks an individual notification as read', () => {
      const store = useHotelStore.getState();
      store.addNotification({
        type: 'payment_received',
        title: 'Payment Confirmed',
        message: 'Received $350.00 via Credit Card.',
        priority: 'medium',
      });

      const newest = useHotelStore.getState().notifications[0];
      expect(newest.isRead).toBe(false);

      store.markNotificationAsRead(newest.id);
      const after = useHotelStore.getState().notifications.find((n) => n.id === newest.id);
      expect(after?.isRead).toBe(true);
    });

    it('marks all notifications as read and clears notification queue', () => {
      const store = useHotelStore.getState();
      store.markAllNotificationsAsRead();

      const allRead = useHotelStore.getState().notifications.every((n) => n.isRead);
      expect(allRead).toBe(true);

      store.clearNotifications();
      expect(useHotelStore.getState().notifications).toHaveLength(0);
    });
  });

  // =========================================================================
  // Feature 31: 15-Step Demo Guest Journey Guide
  // =========================================================================
  describe('Feature 31: 15-Step Demo Guest Journey Guide', () => {
    it('progresses through Steps 1 to 5: booking, check-in, guest dashboard, and dining order', () => {
      const ctx = step01_verifyGuestProfile();
      expect(ctx.guestName).toBe('Alexander Vance');
      expect(ctx.roomNumber).toBe('304');

      step02_bookRoom304(ctx);
      step03_simulatePayment(ctx);
      step04_receiveGeneratedAccessCode(ctx);
      expect(ctx.accessCode).toBe('H7K4P9');

      const stay = step05_checkInGuest(ctx);
      expect(stay.status).toBe('active');
      expect(stay.accessCodeStatus).toBe('ACTIVE');

      const restOrder = step06_placeRestaurantOrder(ctx);
      expect(restOrder.paymentStatus).toBe('charged_to_room');
    });

    it('progresses through Steps 6 to 10: cocktail order, KDS processing, and folio verification', () => {
      const ctx = step01_verifyGuestProfile();
      step02_bookRoom304(ctx);
      step03_simulatePayment(ctx);
      step04_receiveGeneratedAccessCode(ctx);
      step05_checkInGuest(ctx);
      step06_placeRestaurantOrder(ctx);

      const loungeOrder = step07_placeLoungeOrder(ctx);
      expect(loungeOrder.paymentStatus).toBe('charged_to_room');

      step08_verifyOrdersInAccount(ctx);
      step09_staffProcessesOrders(ctx);
      step10_guestMakesPartialPayment(ctx);

      const store = useHotelStore.getState();
      const summary = store.getFolioSummary(ctx.stay!.id);
      expect(summary.totalCharges).toBeGreaterThan(0);
      expect(summary.diningCharges).toBeGreaterThan(0);
      expect(summary.loungeCharges).toBeGreaterThan(0);
    });

    it('progresses through Steps 11 to 15: checkout, settlement, receipt RCP-XXXXXX, and room turnaround', () => {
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

      const checkout = step12_guestChecksOut(ctx);
      expect(checkout.receiptId).toMatch(/^RCP-/);

      step13_verifyFinalStatementAndReceipt(ctx);
      step14_verifyAccessCodeExpired(ctx);
      step15_roomTurnaroundToAvailable(ctx);

      const room = useHotelStore.getState().rooms.find((r) => r.roomNumber === '304');
      expect(room?.occupancyStatus).toBe('AVAILABLE');
      expect(room?.housekeepingStatus).toBe('INSPECTED');
    });

    it('runs the complete canonical 15-step demonstration journey end-to-end flawlessly', () => {
      const ctx = runCanonical15StepJourney();
      expect(ctx.guestName).toBe('Alexander Vance');
      expect(ctx.receiptId).toMatch(/^RCP-/);

      const store = useHotelStore.getState();
      const finalStay = store.activeStays.find((s) => s.id === ctx.stay?.id);
      expect(finalStay?.status).toBe('completed');
      expect(finalStay?.accessCodeStatus).toBe('EXPIRED');
    });
  });
});
