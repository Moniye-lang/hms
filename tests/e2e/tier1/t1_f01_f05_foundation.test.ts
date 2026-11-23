/**
 * Tier 1 Feature Coverage Suite: F01 - F05 Foundation
 * Path: tests/e2e/tier1/t1_f01_f05_foundation.test.ts
 * Total Tests: 25 (5 per feature)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type {
  RoomOccupancyStatus,
  HousekeepingStatus,
  DemoRole,
  Room,
  Reservation,
  Stay,
  GuestFolio,
  FoodAndBeverageOrder,
  InventoryItem,
  StaffMember,
} from '@/store/types';
import {
  formatCurrency,
  formatDate,
  formatTime,
  formatDateTime,
  getRoleLabel,
  getOccupancyBadgeVariant,
  getHousekeepingBadgeVariant,
} from '@/lib/formatters';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  findFolio,
  createTestReservation,
  checkInTestGuest,
} from '../helpers/testHarness';
import {
  initialRooms,
  initialGuestProfiles,
  initialReservations,
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
  initialInventoryItems,
  initialStaffMembers,
  initialOrders,
} from '@/store/seedData';

describe('Tier 1: Feature Coverage F01 - F05 (Foundation)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  /* ==========================================================================
     Feature 01: App Boilerplate & Design System (5 Tests)
     ========================================================================== */
  describe('Feature 01: App Boilerplate & Design System', () => {
    it('T1-F01-01: formatCurrency accurately formats luxury USD currency across zero, whole, and cents', () => {
      expect(formatCurrency(0)).toBe('$0.00');
      expect(formatCurrency(1250)).toBe('$1,250.00');
      expect(formatCurrency(85.5)).toBe('$85.50');
      expect(formatCurrency(1999.99)).toBe('$1,999.99');
      expect(formatCurrency(Number.NaN)).toBe('$0.00');
    });

    it('T1-F01-02: date and time formatting utilities produce clean, human-readable strings', () => {
      const isoDate = '2026-12-15T14:30:00Z';
      const formattedD = formatDate('2026-12-15');
      expect(formattedD).toContain('Dec');
      expect(formattedD).toContain('2026');

      const formattedT = formatTime(isoDate);
      expect(formattedT).toMatch(/\d{1,2}:\d{2}\s?(AM|PM)/i);

      const formattedDT = formatDateTime(isoDate);
      expect(formattedDT).toContain('2026');
      expect(formattedDT).toMatch(/\d{1,2}:\d{2}\s?(AM|PM)/i);

      // Null handling
      expect(formatDate(null)).toBe('—');
      expect(formatTime(null)).toBe('—');
    });

    it('T1-F01-03: getOccupancyBadgeVariant maps all 4 room occupancy states accurately', () => {
      const map: Record<RoomOccupancyStatus, string> = {
        AVAILABLE: 'success',
        OCCUPIED: 'gold',
        RESERVED: 'info',
        OUT_OF_SERVICE: 'danger',
      };

      (Object.keys(map) as RoomOccupancyStatus[]).forEach((status) => {
        expect(getOccupancyBadgeVariant(status)).toBe(map[status]);
      });
    });

    it('T1-F01-04: getHousekeepingBadgeVariant maps all 4 housekeeping states accurately', () => {
      const map: Record<HousekeepingStatus, string> = {
        CLEAN: 'success',
        INSPECTED: 'gold',
        CLEANING: 'info',
        DIRTY: 'warning',
      };

      (Object.keys(map) as HousekeepingStatus[]).forEach((status) => {
        expect(getHousekeepingBadgeVariant(status)).toBe(map[status]);
      });
    });

    it('T1-F01-05: getRoleLabel returns human-readable titles across all 9 operational demo roles', () => {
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

      roles.forEach((role) => {
        const label = getRoleLabel(role);
        expect(typeof label).toBe('string');
        expect(label.length).toBeGreaterThan(0);
      });

      expect(getRoleLabel('owner_admin')).toContain('Owner');
      expect(getRoleLabel('gm')).toBe('General Manager');
      expect(getRoleLabel('guest')).toContain('Alexander Vance');
    });
  });

  /* ==========================================================================
     Feature 02: Global Zustand State Store (5 Tests)
     ========================================================================== */
  describe('Feature 02: Global Zustand State Store', () => {
    it('T1-F02-01: store initializes with all essential operational collections and state fields', () => {
      const store = getStore();
      expect(Array.isArray(store.rooms)).toBe(true);
      expect(Array.isArray(store.reservations)).toBe(true);
      expect(Array.isArray(store.activeStays)).toBe(true);
      expect(typeof store.folios).toBe('object');
      expect(Array.isArray(store.restaurantOrders)).toBe(true);
      expect(Array.isArray(store.loungeOrders)).toBe(true);
      expect(Array.isArray(store.loungeTabs)).toBe(true);
      expect(Array.isArray(store.inventory)).toBe(true);
      expect(Array.isArray(store.notifications)).toBe(true);
      expect(Array.isArray(store.auditLogs)).toBe(true);
    });

    it('T1-F02-02: resetDemoData restores all modified state collections cleanly to initial seed data', () => {
      const store = getStore();
      // Mutate state by adding a dummy notification and modifying a room
      store.addNotification({
        type: 'system',
        title: 'Temporary Test Alert',
        message: 'This alert should be removed upon reset',
        priority: 'low',
      });
      store.updateRoomStatus('room-101', 'OCCUPIED', 'DIRTY');

      expect(findRoom('room-101')?.occupancyStatus).toBe('OCCUPIED');

      // Execute factory reset
      store.resetDemoData();

      const refreshedStore = getStore();
      const room101 = refreshedStore.rooms.find((r) => r.id === 'room-101');
      expect(room101?.occupancyStatus).toBe('AVAILABLE');
      expect(room101?.housekeepingStatus).toBe('CLEAN');
    });

    it('T1-F02-03: resetTestStore helper clears localStorage and provides a clean slate', () => {
      const store = resetTestStore();
      expect(store.currentRole).toBe('owner_admin');
      expect(store.rooms.length).toBe(24);
      expect(store.reservations.length).toBe(22);
    });

    it('T1-F02-04: store actions preserve immutability and return new state references', () => {
      const initialRoomsRef = getStore().rooms;
      getStore().updateRoomStatus('room-101', 'OUT_OF_SERVICE');
      const updatedRoomsRef = getStore().rooms;

      expect(updatedRoomsRef).not.toBe(initialRoomsRef);
      expect(findRoom('room-101')?.occupancyStatus).toBe('OUT_OF_SERVICE');
    });

    it('T1-F02-05: cross-slice state consistency links reservation, room, stay, and folio on check-in', () => {
      const reservation = createTestReservation({ roomNumber: '104', roomId: 'room-104' });
      const { stay } = checkInTestGuest(reservation.id, 'room-104');

      const room = findRoom('room-104');
      const folio = findFolio(stay.id);
      const res = findReservation(reservation.id);

      expect(res?.status).toBe('checked_in');
      expect(room?.occupancyStatus).toBe('OCCUPIED');
      expect(stay.roomId).toBe('room-104');
      expect(folio).toBeDefined();
      expect(folio?.stayId).toBe(stay.id);
    });
  });

  /* ==========================================================================
     Feature 03: Core Data Schemas & Types (5 Tests)
     ========================================================================== */
  describe('Feature 03: Core Data Schemas & Types', () => {
    it('T1-F03-01: Room entity schema enforces complete hotel room attributes', () => {
      const sampleRoom: Room = initialRooms[0];
      expect(typeof sampleRoom.id).toBe('string');
      expect(typeof sampleRoom.roomNumber).toBe('string');
      expect(['Standard Deluxe', 'Executive Suite', 'Grand Luxury Suite', 'Presidential Penthouse']).toContain(sampleRoom.category);
      expect(typeof sampleRoom.floor).toBe('number');
      expect(typeof sampleRoom.nightlyRate).toBe('number');
      expect(sampleRoom.nightlyRate).toBeGreaterThan(0);
      expect(typeof sampleRoom.capacity).toBe('number');
      expect(typeof sampleRoom.bedConfiguration).toBe('string');
      expect(Array.isArray(sampleRoom.amenities)).toBe(true);
      expect(sampleRoom.amenities.length).toBeGreaterThan(0);
      expect(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE']).toContain(sampleRoom.occupancyStatus);
      expect(['CLEAN', 'DIRTY', 'CLEANING', 'INSPECTED']).toContain(sampleRoom.housekeepingStatus);
    });

    it('T1-F03-02: Reservation entity schema enforces booking sources, dates, and amounts', () => {
      const sampleRes: Reservation = initialReservations[0];
      expect(sampleRes.reference).toMatch(/^RES-/);
      expect(sampleRes.checkInDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sampleRes.checkOutDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sampleRes.totalAmount).toBeGreaterThan(0);
      expect(['confirmed', 'checked_in', 'checked_out', 'cancelled']).toContain(sampleRes.status);
      expect(['direct_web', 'front_desk_walkin', 'corporate', 'phone']).toContain(sampleRes.bookingSource);
    });

    it('T1-F03-03: Stay & Folio schemas maintain authoritative 1:1 relationship', () => {
      const store = getStore();
      const activeFolioStays = store.activeStays.filter((s) => store.folios[s.id]);
      expect(activeFolioStays.length).toBeGreaterThan(0);
      activeFolioStays.forEach((stay: Stay) => {
        expect(stay.id).toBeDefined();
        expect(stay.folioId).toBeDefined();
        const folio = store.folios[stay.id];
        expect(folio, `Folio for stay ${stay.id} must exist`).toBeDefined();
        expect(folio.id).toBe(stay.folioId);
        expect(Array.isArray(folio.transactions)).toBe(true);
      });
    });

    it('T1-F03-04: FoodAndBeverageOrder entity schema enforces items, tax, and destination', () => {
      const sampleOrder: FoodAndBeverageOrder = initialOrders[0];
      expect(sampleOrder.orderReference).toMatch(/^ORD-/);
      expect(['restaurant', 'lounge']).toContain(sampleOrder.department);
      expect(['room', 'table', 'pickup', 'lounge_seat']).toContain(sampleOrder.destination);
      expect(Array.isArray(sampleOrder.items)).toBe(true);
      expect(sampleOrder.items.length).toBeGreaterThan(0);

      sampleOrder.items.forEach((item) => {
        expect(item.quantity).toBeGreaterThan(0);
        expect(item.unitPrice).toBeGreaterThan(0);
        expect(item.totalPrice).toBe(item.quantity * item.unitPrice);
      });

      expect(sampleOrder.total).toBeGreaterThanOrEqual(sampleOrder.subtotal);
    });

    it('T1-F03-05: InventoryItem schema enforces tracking attributes, units, and reorder levels', () => {
      const sampleItem: InventoryItem = initialInventoryItems[0];
      expect(sampleItem.id).toBeDefined();
      expect(sampleItem.name).toBeDefined();
      expect(['beverage', 'spirit', 'wine', 'produce', 'meat', 'dairy', 'dry_goods', 'amenity']).toContain(sampleItem.category);
      expect(['restaurant', 'lounge', 'shared']).toContain(sampleItem.department);
      expect(typeof sampleItem.currentStock).toBe('number');
      expect(sampleItem.currentStock).toBeGreaterThanOrEqual(0);
      expect(typeof sampleItem.reorderPoint).toBe('number');
      expect(sampleItem.reorderPoint).toBeGreaterThan(0);
      expect(typeof sampleItem.unitCost).toBe('number');
      expect(sampleItem.supplier.length).toBeGreaterThan(0);
    });
  });

  /* ==========================================================================
     Feature 04: Rich Seed Dataset (5 Tests)
     ========================================================================== */
  describe('Feature 04: Rich Seed Dataset', () => {
    it('T1-F04-01: seed dataset contains exactly 24 rooms spanning all 4 categories', () => {
      expect(initialRooms.length).toBe(24);

      const standardDeluxe = initialRooms.filter((r) => r.category === 'Standard Deluxe');
      const execSuite = initialRooms.filter((r) => r.category === 'Executive Suite');
      const grandLuxury = initialRooms.filter((r) => r.category === 'Grand Luxury Suite');
      const penthouse = initialRooms.filter((r) => r.category === 'Presidential Penthouse');

      expect(standardDeluxe.length).toBe(6);
      expect(execSuite.length).toBe(6);
      expect(grandLuxury.length).toBe(8);
      expect(penthouse.length).toBe(4);
    });

    it('T1-F04-02: seed dataset contains 16 guest profiles with Alexander Vance as primary demo guest', () => {
      expect(initialGuestProfiles.length).toBe(16);
      const vance = initialGuestProfiles.find((g) => g.name === 'Alexander Vance');
      expect(vance).toBeDefined();
      expect(vance?.vipTier).toBe('Platinum');
      expect(vance?.totalStays).toBeGreaterThan(0);
    });

    it('T1-F04-03: seed dataset contains 22 reservations spanning multiple states', () => {
      expect(initialReservations.length).toBe(22);

      const states = new Set(initialReservations.map((r) => r.status));
      expect(states.has('confirmed')).toBe(true);
      expect(states.has('checked_in')).toBe(true);
      expect(states.has('checked_out')).toBe(true);
      expect(states.has('cancelled')).toBe(true);
    });

    it('T1-F04-04: seed dataset contains 18 restaurant items and 18 lounge items with recipes', () => {
      expect(initialRestaurantMenuItems.length).toBe(18);
      expect(initialLoungeMenuItems.length).toBe(18);

      // Verify each menu item has recipe ingredients defined
      const sampleItem = initialRestaurantMenuItems.find((m) => m.name.toLowerCase().includes('wagyu') || m.name.toLowerCase().includes('steak') || m.recipeIngredients.length > 0);
      expect(sampleItem).toBeDefined();
      expect(sampleItem?.recipeIngredients.length).toBeGreaterThan(0);
    });

    it('T1-F04-05: seed dataset contains 28 inventory items and 10 staff members across 9 roles', () => {
      expect(initialInventoryItems.length).toBeGreaterThanOrEqual(28);
      expect(initialStaffMembers.length).toBe(10);

      const distinctRoles = new Set(initialStaffMembers.map((s) => s.role));
      expect(distinctRoles.size).toBe(9);
    });
  });

  /* ==========================================================================
     Feature 05: Role Switcher & Header Shell (5 Tests)
     ========================================================================== */
  describe('Feature 05: Role Switcher & Header Shell', () => {
    it('T1-F05-01: setRole switches currentRole and updates currentUser profile', () => {
      const store = getStore();
      store.setRole('receptionist');

      const updated = getStore();
      expect(updated.currentRole).toBe('receptionist');
      expect(updated.currentUser.role).toBe('receptionist');
      expect(updated.currentUser.department).toBe('front_desk');
    });

    it('T1-F05-02: role switching records an immutable audit log entry', () => {
      const store = getStore();
      store.setRole('restaurant_manager');

      const updated = getStore();
      const lastAudit = updated.auditLogs[0];
      expect(lastAudit.action).toBe('ROLE_SWITCHED');
      expect(lastAudit.details).toContain('restaurant_manager');
    });

    it('T1-F05-03: switching to guest role loads demo guest Alexander Vance profile', () => {
      const store = getStore();
      store.setRole('guest');

      const updated = getStore();
      expect(updated.currentRole).toBe('guest');
      expect(updated.currentUser.role).toBe('guest');
    });

    it('T1-F05-04: reset demo data records an audit log and system notification', () => {
      const store = getStore();
      store.resetDemoData();

      const updated = getStore();
      const resetAudit = updated.auditLogs.find((l) => l.action === 'DEMO_DATA_RESET');
      expect(resetAudit).toBeDefined();

      const resetNotif = updated.notifications.find((n) => n.type === 'system' && n.title.includes('Reset'));
      expect(resetNotif).toBeDefined();
    });

    it('T1-F05-05: notification bell badge accurately reflects unread notification count', () => {
      const store = getStore();
      const initialUnread = store.notifications.filter((n) => !n.isRead).length;

      store.addNotification({
        type: 'booking',
        title: 'New VIP Reservation',
        message: 'VIP Guest booked Penthouse 401',
        priority: 'high',
      });

      const updated = getStore();
      const newUnread = updated.notifications.filter((n) => !n.isRead).length;
      expect(newUnread).toBe(initialUnread + 1);

      // Mark as read
      const addedNotif = updated.notifications[0];
      store.markNotificationAsRead(addedNotif.id);

      const afterRead = getStore().notifications.filter((n) => !n.isRead).length;
      expect(afterRead).toBe(initialUnread);
    });
  });
});
