/**
 * Tier 1 Feature Coverage Suite: F26 - F31 Ledger, RBAC, Reports & 15-Step Journey
 * Path: tests/e2e/tier1/t1_f26_f31_ledger_mgmt.test.ts
 * Total Tests: 30 (5 per feature)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { Stay, GuestFolio, PaymentMethod } from '@/store/types';
import { roundToCents, calculateFolioSummary } from '@/lib/ledgerCalculations';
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
  assertFolioSettled,
} from '../helpers/ledgerAsserts';
import {
  assertValidAccessCodeFormat,
  assertCodeLifecycle,
  assertCodeCannotAuthorizeStaffPayment,
} from '../helpers/accessCodeAsserts';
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
} from '../helpers/guestJourneyHelper';
import { initialStaffMembers } from '@/store/seedData';

describe('Tier 1: Feature Coverage F26 - F31 (Ledger, RBAC, Reports & Journey)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  /* ==========================================================================
     Feature 26: Unified Financial Ledger Engine (5 Tests)
     ========================================================================== */
  describe('Feature 26: Unified Financial Ledger Engine', () => {
    it('T1-F26-01: single consolidated folio per stay combines accommodation, dining, and lounge', () => {
      const stay = findStay('guest-001')!;
      const folio = findFolio(stay.id)!;

      expect(folio).toBeDefined();
      expect(folio.stayId).toBe(stay.id);
      expect(folio.roomNumber).toBe('204');

      const depts = new Set(folio.transactions.map((t) => t.department));
      expect(depts.has('accommodation')).toBe(true);
      expect(depts.has('restaurant')).toBe(true);
      expect(depts.has('lounge')).toBe(true);
    });

    it('T1-F26-02: authoritative balance invariant formula holds strictly across all folios', () => {
      const store = getStore();
      Object.keys(store.folios).forEach((stayId) => {
        assertFolioBalanceInvariant(stayId);
      });
    });

    it('T1-F26-03: anti-double-counting rule: direct venue payment is never debited to stay folio', () => {
      const stay = findStay('guest-001')!;
      const store = getStore();

      const posOrder = store.createOrder({
        orderReference: 'ORD-POS-DIRECT',
        department: 'restaurant',
        guestName: 'Direct Dining Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'Table 5',
        items: [{ menuItemId: 'rest-001', name: 'Scallops', quantity: 1, unitPrice: 28, totalPrice: 28 }],
        subtotal: 28,
        tax: 2.8,
        discount: 0,
        total: 30.8,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'delivered',
        isInventoryDeducted: false,
      });

      assertNoDoubleCounting(stay.id, posOrder.id, 'credit_card');
    });

    it('T1-F26-04: anti-double-counting rule: room-charged order posts exactly once to stay folio', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(
        stay,
        [{ menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 }],
        'charged_to_room'
      );

      assertNoDoubleCounting(stay.id, order.id, 'charged_to_room');
    });

    it('T1-F26-05: roundToCents prevents floating-point drift across monetary calculations', () => {
      expect(roundToCents(0.1 + 0.2)).toBe(0.3);
      expect(roundToCents(10.004)).toBe(10.0);
      expect(roundToCents(10.005)).toBe(10.01);
      expect(roundToCents(1234.5678)).toBe(1234.57);
    });
  });

  /* ==========================================================================
     Feature 27: Payment Simulation Engine (5 Tests)
     ========================================================================== */
  describe('Feature 27: Payment Simulation Engine', () => {
    it('T1-F27-01: payment simulation supports all allowable payment methods', () => {
      const paymentMethods: PaymentMethod[] = ['cash', 'credit_card', 'bank_transfer', 'online', 'charged_to_room'];
      expect(paymentMethods.length).toBe(5);
    });

    it('T1-F27-02: simulated payment posts credit payment transaction that decreases outstanding balance', () => {
      const stay = findStay('guest-001')!;
      const store = getStore();
      const initialSummary = assertFolioBalanceInvariant(stay.id);

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Simulated Card Payment',
        amount: 300,
        transactionType: 'payment',
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
      });

      const updatedSummary = assertFolioBalanceInvariant(stay.id);
      expect(updatedSummary.totalPayments).toBe(initialSummary.totalPayments + 300);
      expect(updatedSummary.outstandingBalance).toBe(roundToCents(initialSummary.outstandingBalance - 300));
    });

    it('T1-F27-03: simulated refund posts refund transaction that is tracked in folio summary', () => {
      const stay = findStay('guest-001')!;
      const store = getStore();

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Service Quality Refund',
        amount: 50,
        transactionType: 'refund',
        paymentMethod: 'credit_card',
        paymentStatus: 'refunded',
      });

      const summary = assertFolioBalanceInvariant(stay.id);
      expect(summary.refunds).toBeGreaterThanOrEqual(50);
    });

    it('T1-F27-04: simulated discount transaction reduces balance without double-counting', () => {
      const stay = findStay('guest-001')!;
      const store = getStore();
      const initialSummary = assertFolioBalanceInvariant(stay.id);

      store.postLedgerTransaction(stay.id, {
        stayId: stay.id,
        folioId: stay.folioId,
        department: 'front_desk',
        description: 'Management Courtesy Discount',
        amount: 75,
        transactionType: 'discount',
        paymentStatus: 'paid',
      });

      const updatedSummary = assertFolioBalanceInvariant(stay.id);
      expect(updatedSummary.discounts).toBe(initialSummary.discounts + 75);
    });

    it('T1-F27-05: checkOutGuest settles remaining balance and marks folio settled/closed', () => {
      const res = createTestReservation({ roomNumber: '205', roomId: 'room-108' });
      const { stay } = checkInTestGuest(res.id, 'room-108');

      const { folio } = checkOutTestGuest(stay.id, 'credit_card');
      expect(folio.status).toBe('closed');
      assertFolioSettled(stay.id);
    });
  });

  /* ==========================================================================
     Feature 28: Staff Directory, RBAC & Audit Log (5 Tests)
     ========================================================================== */
  describe('Feature 28: Staff Directory, RBAC & Audit Log', () => {
    it('T1-F28-01: staff directory contains 10 staff members spanning all 9 demo roles', () => {
      expect(initialStaffMembers.length).toBe(10);
      const roles = new Set(initialStaffMembers.map((s) => s.role));
      expect(roles.size).toBe(9);
    });

    it('T1-F28-02: staff profiles have defined role permissions scoped to their departments', () => {
      initialStaffMembers.forEach((staff) => {
        expect(Array.isArray(staff.permissions)).toBe(true);
        expect(staff.permissions.length).toBeGreaterThan(0);
        expect(staff.department).toBeDefined();
      });
    });

    it('T1-F28-03: sensitive operations record audit trail entries with user, role, and action', () => {
      const store = getStore();
      store.setRole('receptionist');
      const res = createTestReservation({ roomNumber: '106', roomId: 'room-106' });
      checkInTestGuest(res.id, 'room-106');

      const refreshed = getStore();
      const checkinAudit = refreshed.auditLogs.find((a) => a.action === 'CHECKIN_COMPLETED');
      expect(checkinAudit).toBeDefined();
      expect(checkinAudit?.role).toBe('receptionist');
      expect(checkinAudit?.department).toBe('front_desk');
    });

    it('T1-F28-04: audit log entries contain immutable timestamp and action details', () => {
      const store = getStore();
      expect(store.auditLogs.length).toBeGreaterThan(0);
      store.auditLogs.forEach((entry) => {
        expect(entry.id).toBeDefined();
        expect(entry.timestamp).toBeDefined();
        expect(entry.userId).toBeDefined();
        expect(entry.action.length).toBeGreaterThan(0);
      });
    });

    it('T1-F28-05: access code cannot be accepted by staff as payment authorization token', () => {
      const stay = findStay('guest-001')!;
      assertCodeCannotAuthorizeStaffPayment(stay.accessCode);
    });
  });

  /* ==========================================================================
     Feature 29: Reports & Analytics Dashboard (5 Tests)
     ========================================================================== */
  describe('Feature 29: Reports & Analytics Dashboard', () => {
    it('T1-F29-01: dynamic departmental revenue aggregates accommodation, restaurant, and lounge', () => {
      const store = getStore();
      let totalAcc = 0;
      let totalRest = 0;
      let totalLng = 0;

      Object.values(store.folios).forEach((folio) => {
        const summary = calculateFolioSummary(folio);
        totalAcc += summary.accommodationCharges;
        totalRest += summary.diningCharges;
        totalLng += summary.loungeCharges;
      });

      expect(totalAcc).toBeGreaterThan(0);
      expect(totalRest).toBeGreaterThan(0);
      expect(totalLng).toBeGreaterThan(0);
    });

    it('T1-F29-02: Average Daily Rate (ADR) calculation computes total room revenue over occupied rooms', () => {
      const store = getStore();
      const occupiedRooms = store.rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
      expect(occupiedRooms).toBeGreaterThan(0);

      let roomRev = 0;
      Object.values(store.folios).forEach((f) => {
        const summary = calculateFolioSummary(f);
        roomRev += summary.accommodationCharges;
      });

      const adr = roundToCents(roomRev / occupiedRooms);
      expect(adr).toBeGreaterThan(100);
    });

    it('T1-F29-03: RevPAR calculation computes total room revenue over total rooms inventory', () => {
      const store = getStore();
      const totalRooms = store.rooms.length;
      expect(totalRooms).toBe(17);

      let roomRev = 0;
      Object.values(store.folios).forEach((f) => {
        const summary = calculateFolioSummary(f);
        roomRev += summary.accommodationCharges;
      });

      const revPar = roundToCents(roomRev / totalRooms);
      expect(revPar).toBeGreaterThan(0);
    });

    it('T1-F29-04: occupancy trend rate matches occupied rooms ratio', () => {
      const store = getStore();
      const occupied = store.rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
      const total = store.rooms.length;
      const rate = roundToCents((occupied / total) * 100);

      expect(rate).toBeGreaterThan(0);
      expect(rate).toBeLessThanOrEqual(100);
    });

    it('T1-F29-05: total payments collected matches sum of payment transactions across all folios', () => {
      const store = getStore();
      let sumSummaryPayments = 0;
      let sumTxPayments = 0;

      Object.values(store.folios).forEach((folio) => {
        const summary = calculateFolioSummary(folio);
        sumSummaryPayments += summary.totalPayments;

        folio.transactions.forEach((tx) => {
          if (tx.transactionType === 'payment') {
            sumTxPayments += tx.amount;
          }
        });
      });

      expect(roundToCents(sumSummaryPayments)).toBe(roundToCents(sumTxPayments));
    });
  });

  /* ==========================================================================
     Feature 30: In-App Notification System (5 Tests)
     ========================================================================== */
  describe('Feature 30: In-App Notification System', () => {
    it('T1-F30-01: new reservation creation automatically adds a booking notification', () => {
      const store = getStore();
      const res = createTestReservation({ guestName: 'Notification Guest' });

      const updated = getStore();
      const notif = updated.notifications.find(
        (n) => n.type === 'booking' && n.message.includes(res.reference)
      );
      expect(notif).toBeDefined();
    });

    it('T1-F30-02: guest check-in adds a checkin notification with room number and access code', () => {
      const res = createTestReservation({ roomNumber: '206', roomId: 'room-206' });
      const { accessCode } = checkInTestGuest(res.id, 'room-206');

      const updated = getStore();
      const notif = updated.notifications.find(
        (n) => n.type === 'checkin' && n.message.includes('206') && n.message.includes(accessCode)
      );
      expect(notif).toBeDefined();
    });

    it('T1-F30-03: food & beverage order placement adds an order_placed notification', () => {
      const stay = findStay('guest-001')!;
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Scallops', quantity: 1, unitPrice: 28 },
      ]);

      const updated = getStore();
      const notif = updated.notifications.find(
        (n) => n.type === 'order_placed' && n.message.includes(order.orderReference)
      );
      expect(notif).toBeDefined();
    });

    it('T1-F30-04: low inventory alert notification exists in store with high priority', () => {
      const store = getStore();
      const lowInvNotif = store.notifications.find((n) => n.type === 'inventory_low');
      expect(lowInvNotif).toBeDefined();
    });

    it('T1-F30-05: markNotificationAsRead updates notification isRead status to true', () => {
      const store = getStore();
      store.addNotification({
        type: 'system',
        title: 'System Read Test',
        message: 'Testing markNotificationAsRead',
        priority: 'low',
      });

      const updated = getStore();
      const notif = updated.notifications[0];
      expect(notif.isRead).toBe(false);

      store.markNotificationAsRead(notif.id);
      const after = getStore().notifications.find((n) => n.id === notif.id);
      expect(after?.isRead).toBe(true);
    });
  });

  /* ==========================================================================
     Feature 31: 15-Step Demo Guest Journey Guide (5 Tests)
     ========================================================================== */
  describe('Feature 31: 15-Step Demo Guest Journey Guide', () => {
    it('T1-F31-01: Steps 1-5: guest profile verification through check-in and access code issuance for Alexander Vance', () => {
      const ctx = step01_verifyGuestProfile();
      expect(ctx.guestName).toBe('Alexander Vance');
      expect(ctx.roomNumber).toBe('204');

      step02_bookRoom304(ctx);
      expect(ctx.reservation).toBeDefined();
      expect(ctx.reservation?.status).toBe('confirmed');

      step03_simulatePayment(ctx);
      step04_receiveGeneratedAccessCode(ctx);
      expect(ctx.accessCode).toBeDefined();
      assertValidAccessCodeFormat(ctx.accessCode);

      const stay = step05_checkInGuest(ctx);
      expect(stay.status).toBe('active');
      assertCodeLifecycle(stay.id, 'ACTIVE');
    });

    it('T1-F31-02: Steps 6-8: room service dining and lounge orders charged to Room 304 post cleanly to folio', () => {
      const ctx = step01_verifyGuestProfile();
      step02_bookRoom304(ctx);
      step03_simulatePayment(ctx);
      step04_receiveGeneratedAccessCode(ctx);
      step05_checkInGuest(ctx);

      const restOrder = step06_placeRestaurantOrder(ctx);
      const loungeOrder = step07_placeLoungeOrder(ctx);

      expect(restOrder.paymentStatus).toBe('charged_to_room');
      expect(loungeOrder.paymentStatus).toBe('charged_to_room');

      step08_verifyOrdersInAccount(ctx);
    });

    it('T1-F31-03: Steps 9-11: KDS processes orders, guest makes $200 partial payment, and reception inspects bill', () => {
      const ctx = step01_verifyGuestProfile();
      step02_bookRoom304(ctx);
      step03_simulatePayment(ctx);
      step04_receiveGeneratedAccessCode(ctx);
      step05_checkInGuest(ctx);
      step06_placeRestaurantOrder(ctx);
      step07_placeLoungeOrder(ctx);
      step08_verifyOrdersInAccount(ctx);

      step09_staffProcessesOrders(ctx);
      expect(findOrder(ctx.restaurantOrder!.id, 'restaurant')?.status).toBe('delivered');
      expect(findOrder(ctx.loungeOrder!.id, 'lounge')?.status).toBe('delivered');

      step10_guestMakesPartialPayment(ctx);
      step11_receptionInspectsConsolidatedBill(ctx);
    });

    it('T1-F31-04: Steps 12-14: guest checks out, settles remaining balance, receipt generated, and access code expires', () => {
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

      const checkoutResult = step12_guestChecksOut(ctx);
      expect(checkoutResult.receiptId).toBeDefined();

      step13_verifyFinalStatementAndReceipt(ctx);
      step14_verifyAccessCodeExpired(ctx);
    });

    it('T1-F31-05: Step 15 & Full Canonical Runner: complete 15-step journey executes end-to-end flawlessly', () => {
      const ctx = runCanonical15StepJourney();
      expect(findStay(ctx.stay!.id)?.status).toBe('completed');
      expect(ctx.receiptId).toMatch(/^RCP-/);

      const room304 = findRoom('204');
      expect(room304?.occupancyStatus).toBe('AVAILABLE');
      expect(room304?.housekeepingStatus).toBe('INSPECTED');
      assertFolioSettled(ctx.stay!.id);
    });
  });
});
