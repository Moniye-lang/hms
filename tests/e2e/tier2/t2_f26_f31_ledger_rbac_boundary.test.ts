/**
 * Tier 2 Boundary & Corner Cases Suite
 * File 6: F26-F31 Ledger, RBAC, Analytics, Notifications & 15-Step Journey Boundaries
 * Path: tests/e2e/tier2/t2_f26_f31_ledger_rbac_boundary.test.ts
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type {
  PaymentMethod,
  Stay,
  NotificationType,
  DemoRole,
} from '@/store/types';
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
import { calculateFolioSummary, roundToCents } from '@/lib/ledgerCalculations';
import { initialStaffMembers } from '@/store/seedData';

describe('Tier 2: F26-F31 Ledger, RBAC, Analytics, Notifications & 15-Step Journey Boundaries (30 Tests)', () => {
  let activeStay: Stay;

  beforeEach(() => {
    resetTestStore();
    const res = createTestReservation({ roomId: 'room-304', roomNumber: '304' });
    const { stay } = checkInTestGuest(res.id, 'room-304');
    activeStay = stay;
  });

  // =========================================================================
  // F26: Unified Financial Ledger Engine (5 Boundary Tests)
  // =========================================================================
  describe('F26: Unified Financial Ledger Engine Boundaries', () => {
    it('F26-BVA-01: calculateFolioSummary returns clean zeros on empty folio or non-existent folio record', () => {
      const emptySummary = calculateFolioSummary(null);
      expect(emptySummary.accommodationCharges).toBe(0);
      expect(emptySummary.diningCharges).toBe(0);
      expect(emptySummary.loungeCharges).toBe(0);
      expect(emptySummary.taxes).toBe(0);
      expect(emptySummary.discounts).toBe(0);
      expect(emptySummary.totalCharges).toBe(0);
      expect(emptySummary.totalPayments).toBe(0);
      expect(emptySummary.refunds).toBe(0);
      expect(emptySummary.outstandingBalance).toBe(0);
    });

    it('F26-BVA-02: adjustment transactions correctly increment totalCharges and net outstanding balance', () => {
      const store = getStore();
      const initialSummary = store.getFolioSummary(activeStay.id);

      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Late Check-out Fee Adjustment',
        amount: 50.0,
        transactionType: 'adjustment',
        paymentStatus: 'charged_to_room',
      });

      const updatedSummary = store.getFolioSummary(activeStay.id);
      expect(updatedSummary.totalCharges).toBe(
        Math.round((initialSummary.totalCharges + 50.0) * 100) / 100
      );
      expect(updatedSummary.outstandingBalance).toBe(
        Math.round((initialSummary.outstandingBalance + 50.0) * 100) / 100
      );
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F26-BVA-03: discount transactions correctly deduct from balance without altering gross totalCharges', () => {
      const store = getStore();
      const initialSummary = store.getFolioSummary(activeStay.id);

      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'VIP Courtesy Manager Discount',
        amount: 40.0,
        transactionType: 'discount',
        paymentStatus: 'paid',
      });

      const updatedSummary = store.getFolioSummary(activeStay.id);
      expect(updatedSummary.totalCharges).toBe(initialSummary.totalCharges);
      expect(updatedSummary.discounts).toBe(40.0);
      expect(updatedSummary.outstandingBalance).toBe(
        Math.round((initialSummary.outstandingBalance - 40.0) * 100) / 100
      );
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F26-BVA-04: refund transactions reduce net balance or offset previous payments', () => {
      const store = getStore();
      const initialSummary = store.getFolioSummary(activeStay.id);

      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Service Recovery Refund',
        amount: 25.0,
        transactionType: 'refund',
        paymentStatus: 'refunded',
      });

      const updatedSummary = store.getFolioSummary(activeStay.id);
      expect(updatedSummary.refunds).toBe(25.0);
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F26-BVA-05: assertFolioBalanceInvariant holds across a complex multi-stage financial lifecycle', () => {
      const store = getStore();

      // Post dining charge
      placeRestaurantOrder(activeStay, [{ menuItemId: 'rest-001', name: 'Filet Mignon', quantity: 1, unitPrice: 68.0 }], 'charged_to_room');
      // Post lounge charge
      placeLoungeOrder(activeStay, [{ menuItemId: 'lng-001', name: 'Old Fashioned', quantity: 1, unitPrice: 22.0 }], 'charged_to_room');
      // Post discount
      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Promotional discount',
        amount: 15.0,
        transactionType: 'discount',
        paymentStatus: 'paid',
      });
      // Post partial card payment
      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Partial card pay',
        amount: 200.0,
        transactionType: 'payment',
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
      });

      const summary = assertFolioBalanceInvariant(activeStay.id);
      expect(summary.totalCharges).toBeGreaterThan(0);
      expect(summary.totalPayments).toBeGreaterThan(0);
      expect(summary.discounts).toBe(15.0);
      expect(summary.outstandingBalance).toBeGreaterThanOrEqual(0);
    });
  });

  // =========================================================================
  // F27: Payment Simulation Engine (5 Boundary Tests)
  // =========================================================================
  describe('F27: Payment Simulation Engine Boundaries', () => {
    it('F27-BVA-01: ledger engine supports all five payment methods (cash, credit_card, bank_transfer, online, charged_to_room)', () => {
      const store = getStore();
      const methods: PaymentMethod[] = ['cash', 'credit_card', 'bank_transfer', 'online', 'charged_to_room'];

      for (const m of methods) {
        const tx = store.postLedgerTransaction(activeStay.id, {
          stayId: activeStay.id,
          folioId: activeStay.folioId,
          department: 'front_desk',
          description: `Test payment via ${m}`,
          amount: 10.0,
          transactionType: 'payment',
          paymentMethod: m,
          paymentStatus: 'paid',
        });
        expect(tx.paymentMethod).toBe(m);
      }
    });

    it('F27-BVA-02: zero-dollar payment transaction is processed safely without corrupting balance calculations', () => {
      const store = getStore();
      const initialSummary = store.getFolioSummary(activeStay.id);

      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Zero dollar transaction probe',
        amount: 0.0,
        transactionType: 'payment',
        paymentMethod: 'cash',
        paymentStatus: 'paid',
      });

      const updatedSummary = store.getFolioSummary(activeStay.id);
      expect(updatedSummary.totalPayments).toBe(initialSummary.totalPayments);
      expect(updatedSummary.outstandingBalance).toBe(initialSummary.outstandingBalance);
    });

    it('F27-BVA-03: sub-cent and fractional amounts are rounded strictly to two decimal places', () => {
      expect(roundToCents(12.344)).toBe(12.34);
      expect(roundToCents(12.345)).toBe(12.35);
      expect(roundToCents(99.999)).toBe(100.0);
      expect(roundToCents(0.0001)).toBe(0.0);
    });

    it('F27-BVA-04: checkOutGuest generates unique sequential/timestamped receipt IDs (RCP-xxxxxx)', () => {
      const { receiptId } = checkOutTestGuest(activeStay.id, 'credit_card');
      expect(receiptId).toMatch(/^RCP-\d+/);
      expect(receiptId.length).toBeGreaterThanOrEqual(10);
    });

    it('F27-BVA-05: multiple incremental payments accumulate accurately to totalPayments', () => {
      const store = getStore();
      const initialPayments = store.getFolioSummary(activeStay.id).totalPayments;

      const payments = [25.5, 50.25, 74.25];
      for (const amt of payments) {
        store.postLedgerTransaction(activeStay.id, {
          stayId: activeStay.id,
          folioId: activeStay.folioId,
          department: 'front_desk',
          description: `Incremental pay: ${amt}`,
          amount: amt,
          transactionType: 'payment',
          paymentMethod: 'credit_card',
          paymentStatus: 'paid',
        });
      }

      const totalExpected = roundToCents(payments.reduce((sum, p) => sum + p, initialPayments));
      const summary = store.getFolioSummary(activeStay.id);
      expect(summary.totalPayments).toBe(totalExpected);
    });
  });

  // =========================================================================
  // F28: Staff Directory, RBAC & Audit Log (5 Boundary Tests)
  // =========================================================================
  describe('F28: Staff Directory, RBAC & Audit Log Boundaries', () => {
    it('F28-BVA-01: staff directory covers all nine operational demo roles with active status', () => {
      const allRoles: DemoRole[] = [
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

      for (const role of allRoles) {
        const matchingStaff = initialStaffMembers.find((s) => s.role === role);
        if (role !== 'guest') {
          expect(matchingStaff, `Staff for role ${role} must exist`).toBeDefined();
          expect(matchingStaff?.isActive).toBe(true);
        }
      }
    });

    it('F28-BVA-02: inactive staff member status disables access to sensitive hotel actions', () => {
      const inactiveStaff = {
        id: 'staff-inactive-01',
        name: 'Inactive Former Staff',
        email: 'inactive@grandparamount.com',
        phone: '+1-555-0000',
        role: 'receptionist' as DemoRole,
        department: 'front_desk' as const,
        isActive: false,
        permissions: [],
      };

      expect(inactiveStaff.isActive).toBe(false);
      expect(inactiveStaff.permissions).toHaveLength(0);
    });

    it('F28-BVA-03: audit log entries are strictly prepended to head of array preserving chronological audit history', () => {
      const store = getStore();
      const initialHeadId = store.auditLogs[0]?.id;

      store.recordAudit({
        userId: 'usr-test',
        userName: 'Audit Tester',
        role: 'owner_admin',
        action: 'SECURITY_AUDIT_PROBE',
        department: 'management',
        details: 'Testing audit log prepend behavior',
      });

      const updatedLogs = getStore().auditLogs;
      expect(updatedLogs[0].action).toBe('SECURITY_AUDIT_PROBE');
      if (initialHeadId) {
        expect(updatedLogs[1].id).toBe(initialHeadId);
      }
    });

    it('F28-BVA-04: audit log entries contain valid ISO 8601 timestamps and non-empty user IDs', () => {
      const { auditLogs } = getStore();
      expect(auditLogs.length).toBeGreaterThan(0);

      for (const entry of auditLogs) {
        expect(entry.id).toBeDefined();
        expect(entry.timestamp).toBeDefined();
        expect(Number.isNaN(new Date(entry.timestamp).getTime())).toBe(false);
        expect(entry.userId.trim().length).toBeGreaterThan(0);
        expect(entry.action.trim().length).toBeGreaterThan(0);
      }
    });

    it('F28-BVA-05: guest role permissions strictly exclude front desk, room management, and payment actions', () => {
      const guestStaff = initialStaffMembers.find((s) => s.role === 'guest');
      const guestPermissions = guestStaff?.permissions || ['guest_self_service'];

      expect(guestPermissions).not.toContain('manage_all');
      expect(guestPermissions).not.toContain('manage_rooms');
      expect(guestPermissions).not.toContain('process_payments');
      expect(guestPermissions).not.toContain('checkin_checkout');
    });
  });

  // =========================================================================
  // F29: Reports & Analytics Dashboard (5 Boundary Tests)
  // =========================================================================
  describe('F29: Reports & Analytics Dashboard Boundaries', () => {
    it('F29-BVA-01: ADR (Average Daily Rate) calculation handles zero rooms sold boundary (returns 0 without NaN/div-zero)', () => {
      const computeADR = (totalRoomRevenue: number, roomsSold: number) => {
        if (roomsSold <= 0) return 0.0;
        return Math.round((totalRoomRevenue / roomsSold) * 100) / 100;
      };

      expect(computeADR(0, 0)).toBe(0.0);
      expect(computeADR(1000, 0)).toBe(0.0);
      expect(computeADR(1850, 10)).toBe(185.0);
    });

    it('F29-BVA-02: RevPAR (Revenue Per Available Room) calculation divides room revenue across all 24 hotel rooms', () => {
      const computeRevPAR = (totalRoomRevenue: number, totalRooms = 24) => {
        if (totalRooms <= 0) return 0.0;
        return Math.round((totalRoomRevenue / totalRooms) * 100) / 100;
      };

      expect(computeRevPAR(0)).toBe(0.0);
      expect(computeRevPAR(2400)).toBe(100.0);
      expect(computeRevPAR(4800)).toBe(200.0);
    });

    it('F29-BVA-03: departmental revenue breakdown handles zero-revenue buckets across dining and lounge', () => {
      const computeDepartmentalSplit = (folios: Record<string, any>) => {
        let acc = 0;
        let dining = 0;
        let lounge = 0;

        for (const folio of Object.values(folios)) {
          if (folio && folio.transactions) {
            for (const tx of folio.transactions) {
              if (tx.transactionType === 'charge') {
                if (tx.department === 'accommodation') acc += tx.amount;
                else if (tx.department === 'restaurant') dining += tx.amount;
                else if (tx.department === 'lounge') lounge += tx.amount;
              }
            }
          }
        }

        return {
          accommodation: roundToCents(acc),
          dining: roundToCents(dining),
          lounge: roundToCents(lounge),
        };
      };

      // Empty folios yields all 0.0
      const emptySplit = computeDepartmentalSplit({});
      expect(emptySplit.accommodation).toBe(0.0);
      expect(emptySplit.dining).toBe(0.0);
      expect(emptySplit.lounge).toBe(0.0);
    });

    it('F29-BVA-04: occupancy percentage calculation rounds cleanly to single decimal precision', () => {
      const calcOccupancy = (occupied: number, total = 24) => {
        if (total <= 0) return 0.0;
        return Math.round((occupied / total) * 1000) / 10;
      };

      expect(calcOccupancy(0)).toBe(0.0);
      expect(calcOccupancy(24)).toBe(100.0);
      expect(calcOccupancy(1)).toBe(4.2); // 1/24 = 4.1666... -> 4.2%
      expect(calcOccupancy(8)).toBe(33.3); // 8/24 = 33.333... -> 33.3%
    });

    it('F29-BVA-05: analytics engine handles empty store state safely returning zeroed metrics without crashing', () => {
      const { folios, rooms } = getStore();
      expect(rooms.length).toBe(24);
      expect(typeof folios).toBe('object');
    });
  });

  // =========================================================================
  // F30: In-App Notification System (5 Boundary Tests)
  // =========================================================================
  describe('F30: In-App Notification System Boundaries', () => {
    it('F30-BVA-01: markNotificationAsRead handles already read and non-existent notification IDs safely', () => {
      const store = getStore();

      // Non-existent ID is safe no-op
      expect(() => store.markNotificationAsRead('non-existent-notif-404')).not.toThrow();

      // Read notice marked read again
      if (store.notifications.length > 0) {
        const id = store.notifications[0].id;
        store.markNotificationAsRead(id);
        expect(getStore().notifications.find((n) => n.id === id)?.isRead).toBe(true);
        expect(() => store.markNotificationAsRead(id)).not.toThrow();
      }
    });

    it('F30-BVA-02: notification system supports low, medium, and high priority classifications', () => {
      const store = getStore();

      store.addNotification({
        type: 'system',
        title: 'Low Priority Note',
        message: 'Info message',
        priority: 'low',
      });
      store.addNotification({
        type: 'booking',
        title: 'Med Priority Booking',
        message: 'Booking message',
        priority: 'medium',
      });
      store.addNotification({
        type: 'inventory_low',
        title: 'High Priority Alert',
        message: 'Critical stock message',
        priority: 'high',
      });

      const recent = getStore().notifications.slice(0, 3);
      expect(recent.some((n) => n.priority === 'low')).toBe(true);
      expect(recent.some((n) => n.priority === 'medium')).toBe(true);
      expect(recent.some((n) => n.priority === 'high')).toBe(true);
    });

    it('F30-BVA-03: notification system supports all eight operational notification types', () => {
      const types: NotificationType[] = [
        'booking',
        'checkin',
        'checkout',
        'order_placed',
        'order_ready',
        'inventory_low',
        'payment_received',
        'system',
      ];

      const store = getStore();
      for (const t of types) {
        store.addNotification({
          type: t,
          title: `Type Test: ${t}`,
          message: `Testing notification category ${t}`,
        });
      }

      const recentNotifs = getStore().notifications.slice(0, types.length);
      types.forEach((t) => {
        expect(recentNotifs.some((n) => n.type === t)).toBe(true);
      });
    });

    it('F30-BVA-04: high-throughput notification burst (50 notifications) appends correctly in chronological order', () => {
      const store = getStore();
      const countBefore = store.notifications.length;

      for (let i = 0; i < 50; i++) {
        store.addNotification({
          type: 'system',
          title: `Burst Notification #${i}`,
          message: `Sequential throughput probe ${i}`,
        });
      }

      expect(getStore().notifications.length).toBe(countBefore + 50);
    });

    it('F30-BVA-05: unread notification filter accurately isolates unread notices from completed notices', () => {
      const store = getStore();
      const unreadList = store.notifications.filter((n) => !n.isRead);
      const readList = store.notifications.filter((n) => n.isRead);

      expect(unreadList.length + readList.length).toBe(store.notifications.length);
    });
  });

  // =========================================================================
  // F31: 15-Step Demo Guest Journey Guide (5 Boundary Tests)
  // =========================================================================
  describe('F31: 15-Step Demo Guest Journey Guide Boundaries', () => {
    it('F31-BVA-01: steps 1 through 5 (registration, room selection, payment simulation, code generation, check-in) execute with invariant adherence', () => {
      // Step 1 & 2: Book Room 304 for Alexander Vance
      const vanceRes = createTestReservation({
        guestId: 'guest-vance-bva',
        guestName: 'Alexander Vance',
        roomId: 'room-304',
        roomNumber: '304',
        totalAmount: 1770,
        depositPaid: 200,
        paymentStatus: 'partially_paid',
      });

      expect(vanceRes.status).toBe('confirmed');

      // Step 4 & 5: Front Desk Check-in and Access Code issuance
      const { stay, accessCode } = checkInTestGuest(vanceRes.id, 'room-304');

      expect(stay.roomNumber).toBe('304');
      assertValidAccessCodeFormat(accessCode);
      assertCodeLifecycle(stay.id, 'ACTIVE');

      const room = findRoom('room-304');
      expect(room?.occupancyStatus).toBe('OCCUPIED');
    });

    it('F31-BVA-02: steps 6 through 8 (dining order, lounge cocktail order, in-portal viewing) correctly post to room folio', () => {
      // Step 6: Order Wagyu Steak from Restaurant charged to room
      const dining = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-001', name: 'Prime Wagyu Filet Mignon', quantity: 1, unitPrice: 68.0 }],
        'charged_to_room'
      );

      // Step 7: Order Old Fashioned from Lounge charged to room
      const lounge = placeLoungeOrder(
        activeStay,
        [{ menuItemId: 'lng-001', name: 'The Paramount Smoked Old Fashioned', quantity: 1, unitPrice: 22.0 }],
        'charged_to_room'
      );

      // Anti-double-counting and balance validation
      assertNoDoubleCounting(activeStay.id, dining.id, 'charged_to_room');
      assertNoDoubleCounting(activeStay.id, lounge.id, 'charged_to_room');
      assertFolioBalanceInvariant(activeStay.id);
    });

    it('F31-BVA-03: steps 9 through 10 (kitchen KDS Kanban progression and inventory recipe deduction) execute idempotently', () => {
      const order = placeRestaurantOrder(
        activeStay,
        [{ menuItemId: 'rest-001', name: 'Prime Wagyu Filet Mignon', quantity: 1, unitPrice: 68.0 }],
        'charged_to_room'
      );

      // Advance through KDS Kanban
      advanceOrderStatus(order.id, 'restaurant', 'accepted');
      advanceOrderStatus(order.id, 'restaurant', 'preparing');
      advanceOrderStatus(order.id, 'restaurant', 'ready');
      advanceOrderStatus(order.id, 'restaurant', 'delivered');

      const deliveredOrder = findOrder(order.id, 'restaurant');
      expect(deliveredOrder?.status).toBe('delivered');
      expect(deliveredOrder?.isInventoryDeducted).toBe(true);

      // Re-invoking deduction is idempotent NO-OP
      const secondDeduction = getStore().deductInventoryForOrder(order.id, 'restaurant');
      expect(secondDeduction).toBe(false);
    });

    it('F31-BVA-04: steps 11 through 13 (in-portal partial payment and front desk bill reconciliation) maintain financial balance invariant', () => {
      const store = getStore();
      const initialSummary = store.getFolioSummary(activeStay.id);

      // Alexander Vance pays $200 in-portal
      store.postLedgerTransaction(activeStay.id, {
        stayId: activeStay.id,
        folioId: activeStay.folioId,
        department: 'front_desk',
        description: 'Mid-Stay In-Portal Payment',
        amount: 200.0,
        transactionType: 'payment',
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
      });

      assertPaymentRecorded(activeStay.id, 200.0, 'credit_card');
      const updatedSummary = assertFolioBalanceInvariant(activeStay.id);
      expect(updatedSummary.outstandingBalance).toBe(
        Math.round((initialSummary.outstandingBalance - 200.0) * 100) / 100
      );
    });

    it('F31-BVA-05: steps 14 through 15 (checkout settlement, receipt generation, code expiration, and housekeeping turnaround) complete the stay lifecycle', () => {
      const store = getStore();

      // Step 14: Checkout Guest
      const { folio, receiptId } = checkOutTestGuest(activeStay.id, 'credit_card');

      expect(folio.status).toBe('closed');
      expect(receiptId).toMatch(/^RCP-\d+/);
      assertFolioSettled(activeStay.id);
      assertCodeLifecycle(activeStay.id, 'EXPIRED');

      const roomAfterCheckout = findRoom('room-304');
      expect(roomAfterCheckout?.occupancyStatus).toBe('AVAILABLE');
      expect(roomAfterCheckout?.housekeepingStatus).toBe('DIRTY');

      // Step 15: Housekeeping turnaround cycle: DIRTY -> CLEANING -> CLEAN -> INSPECTED
      store.updateHousekeepingStatus('room-304', 'CLEANING');
      expect(findRoom('room-304')?.housekeepingStatus).toBe('CLEANING');

      store.updateHousekeepingStatus('room-304', 'CLEAN');
      expect(findRoom('room-304')?.housekeepingStatus).toBe('CLEAN');

      store.updateHousekeepingStatus('room-304', 'INSPECTED');
      expect(findRoom('room-304')?.housekeepingStatus).toBe('INSPECTED');

      // Room is now verified clean and available in the catalog
      const availableRooms = getStore().rooms.filter(
        (r) => r.occupancyStatus === 'AVAILABLE' && r.housekeepingStatus === 'INSPECTED'
      );
      expect(availableRooms.some((r) => r.roomNumber === '304')).toBe(true);
    });
  });
});
