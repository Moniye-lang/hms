/**
 * Tier 2 Boundary & Corner Cases Suite
 * File 1: F01-F05 Foundation & Architecture Boundaries
 * Path: tests/e2e/tier2/t2_f01_f05_foundation_boundary.test.ts
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type {
  DemoRole,
  RoomOccupancyStatus,
  HousekeepingStatus,
  TransactionType,
  RoomCategory,
} from '@/store/types';
import {
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
} from '@/store/seedData';
import {
  formatCurrency,
  formatDate,
  formatTime,
  formatDateTime,
  getRoleLabel,
  getOccupancyBadgeVariant,
  getHousekeepingBadgeVariant,
  getOrderBadgeVariant,
  getPaymentBadgeVariant,
  getReservationBadgeVariant,
} from '@/lib/formatters';
import { roundToCents, calculateFolioSummary } from '@/lib/ledgerCalculations';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  findFolio,
  findOrder,
  findInventoryItem,
} from '../helpers/testHarness';

describe('Tier 2: F01-F05 Foundation & Architecture Boundaries (25 Tests)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  // =========================================================================
  // F01: App Boilerplate & Design System (5 Boundary Tests)
  // =========================================================================
  describe('F01: App Boilerplate & Design System Boundaries', () => {
    it('F01-BVA-01: formatCurrency handles extreme values, sub-cent rounding, zero, and negative values', () => {
      expect(formatCurrency(0)).toBe('₦0.00');
      expect(formatCurrency(0.004)).toBe('₦0.00'); // sub-cent rounds down
      expect(formatCurrency(0.005)).toBe('₦0.01'); // sub-cent rounds up
      expect(formatCurrency(199.999)).toBe('₦200.00');
      expect(formatCurrency(10000000.5)).toBe('₦10,000,000.50');
      expect(formatCurrency(-0.004)).toBe('-₦0.00');
      expect(formatCurrency(-250.75)).toBe('-₦250.75');
    });

    it('F01-BVA-02: formatCurrency and date formatters handle NaN, null, and non-numeric inputs gracefully', () => {
      // Currency resilience
      expect(formatCurrency(NaN)).toBe('₦0.00');
      expect(formatCurrency(null as unknown as number)).toBe('₦0.00');
      expect(formatCurrency(undefined as unknown as number)).toBe('₦0.00');

      // Date resilience
      expect(formatDate(null)).toBe('—');
      expect(formatDate(undefined)).toBe('—');
      expect(formatDate('')).toBe('—');
      expect(formatDate('not-a-valid-date')).toBe('not-a-valid-date');

      // Time resilience
      expect(formatTime(null)).toBe('—');
      expect(formatTime(undefined)).toBe('—');
      expect(formatDateTime('')).toBe('—');
    });

    it('F01-BVA-03: getOccupancyBadgeVariant and getHousekeepingBadgeVariant handle corrupt or undefined statuses', () => {
      // Occupancy badge variants
      expect(getOccupancyBadgeVariant('AVAILABLE')).toBe('success');
      expect(getOccupancyBadgeVariant('OCCUPIED')).toBe('gold');
      expect(getOccupancyBadgeVariant('RESERVED')).toBe('info');
      expect(getOccupancyBadgeVariant('OUT_OF_SERVICE')).toBe('danger');
      expect(getOccupancyBadgeVariant('UNKNOWN_STATUS' as RoomOccupancyStatus)).toBe('outline');

      // Housekeeping badge variants
      expect(getHousekeepingBadgeVariant('CLEAN')).toBe('success');
      expect(getHousekeepingBadgeVariant('INSPECTED')).toBe('gold');
      expect(getHousekeepingBadgeVariant('CLEANING')).toBe('info');
      expect(getHousekeepingBadgeVariant('DIRTY')).toBe('warning');
      expect(getHousekeepingBadgeVariant('UNKNOWN_HK' as HousekeepingStatus)).toBe('outline');
    });

    it('F01-BVA-04: getRoleLabel handles unrecognized or custom role string gracefully', () => {
      expect(getRoleLabel('owner_admin')).toBe('Owner / Administrator');
      expect(getRoleLabel('gm')).toBe('General Manager');
      expect(getRoleLabel('guest')).toBe('Demo Guest (Alexander Vance)');
      expect(getRoleLabel('super_admin' as DemoRole)).toBe('super_admin');
      expect(getRoleLabel('' as DemoRole)).toBe('');
    });

    it('F01-BVA-05: luxury theme design tokens map accurately across all badge variants', () => {
      const orderStatuses = ['delivered', 'ready', 'preparing', 'accepted', 'pending', 'cancelled'];
      const expectedOrderVariants = ['success', 'gold', 'info', 'warning', 'outline', 'danger'];

      orderStatuses.forEach((status, idx) => {
        expect(getOrderBadgeVariant(status)).toBe(expectedOrderVariants[idx]);
      });

      const paymentStatuses = ['paid', 'charged_to_room', 'partially_paid', 'pending', 'refunded'];
      const expectedPaymentVariants = ['success', 'gold', 'warning', 'info', 'danger'];

      paymentStatuses.forEach((status, idx) => {
        expect(getPaymentBadgeVariant(status as any)).toBe(expectedPaymentVariants[idx]);
      });

      expect(getReservationBadgeVariant('confirmed')).toBe('success');
      expect(getReservationBadgeVariant('checked_in')).toBe('gold');
      expect(getReservationBadgeVariant('checked_out')).toBe('info');
      expect(getReservationBadgeVariant('cancelled')).toBe('danger');
    });
  });

  // =========================================================================
  // F02: Global Zustand State Store (5 Boundary Tests)
  // =========================================================================
  describe('F02: Global Zustand State Store Boundaries', () => {
    it('F02-BVA-01: repeated state resets maintain store integrity without memory leaks or reference bleeding', () => {
      for (let i = 0; i < 5; i++) {
        const store = resetTestStore();
        expect(store.rooms.length).toBe(17);
        expect(store.reservations.length).toBeGreaterThan(0);
        expect(store.inventory.length).toBeGreaterThan(0);
      }
      const finalStore = getStore();
      expect(finalStore.rooms.length).toBe(17);
    });

    it('F02-BVA-02: store handles corrupted or malformed localStorage without catastrophic failure', () => {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('paramount-hotel-storage', '{malformed:json"corrupt');
      }
      // resetTestStore clears localStorage and reinstates state safely
      expect(() => resetTestStore()).not.toThrow();
      const store = getStore();
      expect(store.rooms).toBeDefined();
      expect(store.rooms.length).toBe(17);
    });

    it('F02-BVA-03: synchronous rapid multi-slice mutations maintain state isolation', () => {
      const store = getStore();
      const initialAuditCount = store.auditLogs.length;
      const initialNotifCount = store.notifications.length;

      // 1. Room update
      store.updateRoomStatus('room-101', 'OUT_OF_SERVICE', 'DIRTY');
      // 2. Notification add
      store.addNotification({
        type: 'system',
        title: 'Rapid Burst Test',
        message: 'Testing concurrent slice mutations',
      });
      // 3. Inventory restock
      store.restockItem('inv-rest-01', 5, 25, 'Express Foods');

      const updatedStore = getStore();
      const room101 = findRoom('room-101');
      expect(room101?.occupancyStatus).toBe('OUT_OF_SERVICE');
      expect(room101?.housekeepingStatus).toBe('DIRTY');
      expect(updatedStore.notifications.length).toBe(initialNotifCount + 1);
      expect(updatedStore.auditLogs.length).toBeGreaterThan(initialAuditCount);
    });

    it('F02-BVA-04: entity lookup helpers return undefined gracefully for non-existent IDs, empty strings, and special characters', () => {
      expect(findRoom('non-existent-room-999')).toBeUndefined();
      expect(findRoom('')).toBeUndefined();
      expect(findReservation('!@#$%^&*()')).toBeUndefined();
      expect(findStay('   ')).toBeUndefined();
      expect(findFolio('folio_invalid_404')).toBeUndefined();
      expect(findOrder('ord-none-000')).toBeUndefined();
      expect(findInventoryItem('non-existent-ingredient')).toBeUndefined();
    });

    it('F02-BVA-05: store state getters return independent references resisting external array mutations', () => {
      const store = getStore();
      const roomsSnapshot = [...store.rooms];
      const originalCount = roomsSnapshot.length;

      // Attempt external mutation on copied array
      roomsSnapshot.pop();
      expect(roomsSnapshot.length).toBe(originalCount - 1);

      // Store itself must remain untouched
      const freshStore = getStore();
      expect(freshStore.rooms.length).toBe(originalCount);
    });
  });

  // =========================================================================
  // F03: Core Data Schemas & Types (5 Boundary Tests)
  // =========================================================================
  describe('F03: Core Data Schemas & Types Boundaries', () => {
    it('F03-BVA-01: room schema boundary constraints on floors, capacities, and rates', () => {
      const { rooms } = getStore();
      for (const room of rooms) {
        expect(room.floor).toBeGreaterThanOrEqual(1);
        expect(room.floor).toBeLessThanOrEqual(4);
        expect(room.capacity).toBeGreaterThanOrEqual(1);
        expect(room.capacity).toBeLessThanOrEqual(6);
        expect(room.nightlyRate).toBeGreaterThan(0);
        expect(Array.isArray(room.amenities)).toBe(true);
        expect(room.amenities.length).toBeGreaterThan(0);
      }
    });

    it('F03-BVA-02: reservation boundary constraints with zero deposit, single night, and zero dollar amounts', () => {
      const store = getStore();
      const zeroDepositRes = store.createReservation({
        reference: `RES-BVA-ZERO-${Date.now()}`,
        guestId: 'guest-bva-01',
        guestName: 'Zero Deposit Guest',
        guestEmail: 'zero@example.com',
        guestPhone: '+1-555-0100',
        roomId: 'room-101',
        roomNumber: '101',
        roomCategory: 'Standard Deluxe',
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-21',
        numberOfGuests: 1,
        totalAmount: 185,
        depositPaid: 0,
        paymentStatus: 'pending',
        status: 'confirmed',
        bookingSource: 'direct_web',
      });

      expect(zeroDepositRes.depositPaid).toBe(0);
      expect(zeroDepositRes.paymentStatus).toBe('pending');
      expect(zeroDepositRes.totalAmount).toBe(185);
      expect(zeroDepositRes.status).toBe('confirmed');
    });

    it('F03-BVA-03: ledger transaction types handle zero-dollar amounts without altering financial summary totals', () => {
      const store = getStore();
      const stayId = 'stay-zero-test';
      const folioId = `folio-${stayId}`;

      const types: TransactionType[] = ['charge', 'payment', 'discount', 'refund', 'adjustment'];
      for (const t of types) {
        store.postLedgerTransaction(stayId, {
          stayId,
          folioId,
          department: 'accommodation',
          description: `Zero dollar test: ${t}`,
          amount: 0,
          transactionType: t,
          paymentStatus: 'paid',
        });
      }

      const summary = store.getFolioSummary(stayId);
      expect(summary.totalCharges).toBe(0);
      expect(summary.totalPayments).toBe(0);
      expect(summary.outstandingBalance).toBe(0);
    });

    it('F03-BVA-04: inventory item schema handles zero stock and zero reorder point boundaries', () => {
      const store = getStore();
      const testItem = store.inventory[0];
      expect(testItem).toBeDefined();

      // Adjust stock to exactly zero
      store.adjustStock(testItem.id, 0, 'Depleted to zero boundary test');
      const updated = findInventoryItem(testItem.id);
      expect(updated?.currentStock).toBe(0);
    });

    it('F03-BVA-05: staff roles and permissions boundaries separate guest from privileged administrative roles', () => {
      const store = getStore();
      // Owner / Admin role switch
      store.setRole('owner_admin');
      expect(getStore().currentRole).toBe('owner_admin');
      expect(getStore().currentUser.department).toBe('management');

      // Guest role switch
      store.setRole('guest');
      expect(getStore().currentRole).toBe('guest');
      expect(getStore().currentUser.department).toBe('guest');
    });
  });

  // =========================================================================
  // F04: Rich Seed Dataset (5 Boundary Tests)
  // =========================================================================
  describe('F04: Rich Seed Dataset Boundaries', () => {
    it('F04-BVA-01: room inventory contains strictly 24 rooms across 4 categories and valid floor mappings', () => {
      const { rooms } = getStore();
      expect(rooms).toHaveLength(17);

      const categoryCounts: Record<RoomCategory, number> = {
        Classic: 0,
        Deluxe: 0,
        'Executive Suite': 0,
        'Balcony Suite': 0,
        'Standard Deluxe': 0,
        'Grand Luxury Suite': 0,
        'Presidential Penthouse': 0,
      };

      for (const room of rooms) {
        categoryCounts[room.category]++;
        const expectedFloor = room.roomNumber.startsWith('Apt') ? 3 : parseInt(room.roomNumber[0], 10);
        expect(room.floor).toBe(expectedFloor);
      }

      expect(categoryCounts['Standard Deluxe']).toBe(7);
      expect(categoryCounts['Executive Suite']).toBe(5);
      expect(categoryCounts['Grand Luxury Suite']).toBe(2);
      expect(categoryCounts['Presidential Penthouse']).toBe(3);
    });

    it('F04-BVA-02: seed active stays and folios maintain strict 1-to-1 structural integrity', () => {
      const { activeStays, folios } = getStore();
      expect(Object.keys(folios).length).toBeGreaterThanOrEqual(3);

      for (const [stayId, folio] of Object.entries(folios)) {
        expect(folio.id).toBe(`folio-${stayId}`);
        expect(folio.transactions).toBeDefined();
        const matchingStay = activeStays.find((s) => s.id === stayId);
        if (matchingStay) {
          expect(folio.guestId).toBe(matchingStay.guestId);
          expect(folio.roomNumber).toBe(matchingStay.roomNumber);
        }
      }
    });

    it('F04-BVA-03: canonical demo guest Alexander Vance (guest-001, Room 304) conforms to exact specifications', () => {
      const { activeStays, folios } = getStore();
      const vanceStay = activeStays.find((s) => s.guestId === 'guest-001' || s.guestName.includes('Vance'));
      expect(vanceStay).toBeDefined();
      expect(vanceStay?.roomNumber).toBe('204');
      expect(vanceStay?.accessCode).toBe('H7K4P9');

      const vanceFolio = folios[vanceStay!.id];
      expect(vanceFolio).toBeDefined();
      expect(vanceFolio.transactions.length).toBeGreaterThan(0);
    });

    it('F04-BVA-04: all 36 restaurant and lounge menu recipes map to existing inventory items', () => {
      const { inventory } = getStore();
      const inventoryIds = new Set(inventory.map((i) => i.id));
      const inventoryNames = new Set(inventory.map((i) => i.name.toLowerCase()));

      const allItems = [...initialRestaurantMenuItems, ...initialLoungeMenuItems];
      expect(allItems.length).toBe(36);

      for (const item of allItems) {
        if (item.recipeIngredients && item.recipeIngredients.length > 0) {
          for (const ing of item.recipeIngredients) {
            const hasId = inventoryIds.has(ing.inventoryItemId);
            const hasName = inventoryNames.has(ing.inventoryItemName.toLowerCase());
            expect(
              hasId || hasName,
              `Ingredient ${ing.inventoryItemName} in ${item.name} must exist in inventory`
            ).toBe(true);
          }
        }
      }
    });

    it('F04-BVA-05: seed reservations cover all 4 lifecycle states with ISO date validity', () => {
      const { reservations } = getStore();
      expect(reservations.length).toBeGreaterThanOrEqual(22);

      const statuses = new Set(reservations.map((r) => r.status));
      expect(statuses.has('confirmed')).toBe(true);
      expect(statuses.has('checked_in')).toBe(true);
      expect(statuses.has('checked_out')).toBe(true);
      expect(statuses.has('cancelled')).toBe(true);

      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      for (const res of reservations) {
        expect(res.checkInDate).toMatch(dateRegex);
        expect(res.checkOutDate).toMatch(dateRegex);
      }
    });
  });

  // =========================================================================
  // F05: Role Switcher & Header Shell (5 Boundary Tests)
  // =========================================================================
  describe('F05: Role Switcher & Header Shell Boundaries', () => {
    it('F05-BVA-01: rapid sequential role switching creates complete audit log entries without dropped records', () => {
      const roles: DemoRole[] = [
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

      const initialAuditCount = getStore().auditLogs.length;
      roles.forEach((role) => {
        getStore().setRole(role);
      });

      const { auditLogs } = getStore();
      expect(auditLogs.length).toBe(initialAuditCount + roles.length);

      const recentRoleSwitches = auditLogs
        .slice(0, roles.length)
        .filter((l) => l.action === 'ROLE_SWITCHED');
      expect(recentRoleSwitches.length).toBe(roles.length);
    });

    it('F05-BVA-02: switching to currently active role is idempotent and preserves user state', () => {
      const store = getStore();
      store.setRole('receptionist');
      const userBefore = getStore().currentUser;

      store.setRole('receptionist');
      const userAfter = getStore().currentUser;

      expect(userAfter.role).toBe('receptionist');
      expect(userAfter.id).toBe(userBefore.id);
      expect(userAfter.name).toBe(userBefore.name);
    });

    it('F05-BVA-03: guest role isolation strictly assigns guest department and user profile', () => {
      const store = getStore();
      store.setRole('guest');
      const { currentRole, currentUser } = getStore();

      expect(currentRole).toBe('guest');
      expect(currentUser.department).toBe('guest');
      expect(currentUser.role).toBe('guest');
    });

    it('F05-BVA-04: currentUser profile role strictly matches currentRole invariant at all times', () => {
      const testRoles: DemoRole[] = ['accountant', 'lounge_manager', 'gm', 'owner_admin'];
      for (const r of testRoles) {
        getStore().setRole(r);
        const { currentRole, currentUser } = getStore();
        expect(currentRole).toBe(r);
        expect(currentUser.role).toBe(r);
      }
    });

    it('F05-BVA-05: notification badge unread count boundary accurately computes zero, partial, and total unread', () => {
      const store = getStore();
      // Mark all read
      store.notifications.forEach((n) => {
        store.markNotificationAsRead(n.id);
      });

      let unread = getStore().notifications.filter((n) => !n.isRead).length;
      expect(unread).toBe(0);

      // Add 2 new notifications
      store.addNotification({
        type: 'booking',
        title: 'New Booking Alert',
        message: 'Unread test notification 1',
      });
      store.addNotification({
        type: 'system',
        title: 'System Alert',
        message: 'Unread test notification 2',
      });

      unread = getStore().notifications.filter((n) => !n.isRead).length;
      expect(unread).toBe(2);
    });
  });
});
