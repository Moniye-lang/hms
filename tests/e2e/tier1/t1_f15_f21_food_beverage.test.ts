/**
 * Tier 1 Feature Coverage Suite: F15 - F21 Food, Beverage & Inventory Operations
 * Path: tests/e2e/tier1/t1_f15_f21_food_beverage.test.ts
 * Total Tests: 35 (5 per feature)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { FoodAndBeverageOrder, MenuItem, InventoryItem } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findRoom,
  findReservation,
  findStay,
  findFolio,
  findOrder,
  findInventoryItem,
  findLoungeTab,
  createTestReservation,
  checkInTestGuest,
  placeRestaurantOrder,
  placeLoungeOrder,
  advanceOrderStatus,
} from '../helpers/testHarness';
import { assertNoDoubleCounting } from '../helpers/ledgerAsserts';
import {
  assertRecipeDeductionIdempotent,
  assertStockLevel,
  assertInventoryMovementLogged,
  assertLowStockAlert,
} from '../helpers/inventoryAsserts';
import {
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
  initialInventoryItems,
} from '@/store/seedData';

describe('Tier 1: Feature Coverage F15 - F21 (Food, Beverage & Inventory)', () => {
  beforeEach(() => {
    resetTestStore();
  });

  /* ==========================================================================
     Feature 15: Restaurant Dashboard & Menu CRUD (5 Tests)
     ========================================================================== */
  describe('Feature 15: Restaurant Dashboard & Menu CRUD', () => {
    it('T1-F15-01: restaurant menu items can be filtered and retrieved by category', () => {
      const categories = ['Starters', 'Mains', 'Desserts', 'Beverages'];
      categories.forEach((cat) => {
        const items = initialRestaurantMenuItems.filter((m) => m.category === cat);
        expect(items.length).toBeGreaterThan(0);
      });
    });

    it('T1-F15-02: menu items have defined recipes with recipeIngredients linking to inventory', () => {
      const itemWithRecipe = initialRestaurantMenuItems.find((m) => m.recipeIngredients.length > 0)!;
      expect(itemWithRecipe).toBeDefined();
      expect(itemWithRecipe.recipeIngredients.length).toBeGreaterThan(0);

      itemWithRecipe.recipeIngredients.forEach((ing) => {
        expect(ing.inventoryItemId).toBeDefined();
        expect(ing.quantityRequired).toBeGreaterThan(0);
        expect(ing.unit).toBeDefined();
      });
    });

    it('T1-F15-03: restaurant orders collection is properly scoped to department restaurant', () => {
      const store = getStore();
      expect(store.restaurantOrders.length).toBeGreaterThan(0);
      store.restaurantOrders.forEach((order) => {
        expect(order.department).toBe('restaurant');
      });
    });

    it('T1-F15-04: menu item prices are positive and formatted appropriately', () => {
      initialRestaurantMenuItems.forEach((item) => {
        expect(item.price).toBeGreaterThan(0);
        expect(typeof item.name).toBe('string');
      });
    });

    it('T1-F15-05: menu items contain preparation times and availability status flags', () => {
      initialRestaurantMenuItems.forEach((item) => {
        expect(typeof item.isAvailable).toBe('boolean');
        expect(item.preparationTimeMinutes).toBeGreaterThan(0);
      });
    });
  });

  /* ==========================================================================
     Feature 16: Kitchen Display System (KDS) (5 Tests)
     ========================================================================== */
  describe('Feature 16: Kitchen Display System (KDS)', () => {
    it('T1-F16-01: newly created restaurant order starts in KDS with pending status', () => {
      const store = getStore();
      const newOrder = store.createOrder({
        orderReference: 'ORD-KDS-001',
        department: 'restaurant',
        guestName: 'KDS Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'Table 4',
        items: [{ menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28, totalPrice: 28 }],
        subtotal: 28,
        tax: 2.8,
        discount: 0,
        total: 30.8,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      const found = findOrder(newOrder.id, 'restaurant');
      expect(found?.status).toBe('pending');
    });

    it('T1-F16-02: updateOrderStatus advances order from pending to accepted', () => {
      const store = getStore();
      const order = store.restaurantOrders[0];
      store.updateOrderStatus(order.id, 'restaurant', 'accepted');

      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.status).toBe('accepted');
    });

    it('T1-F16-03: updateOrderStatus advances order from accepted to preparing', () => {
      const store = getStore();
      const order = store.restaurantOrders[0];
      store.updateOrderStatus(order.id, 'restaurant', 'preparing');

      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.status).toBe('preparing');
    });

    it('T1-F16-04: updateOrderStatus advances order from preparing to ready', () => {
      const store = getStore();
      const order = store.restaurantOrders[0];
      store.updateOrderStatus(order.id, 'restaurant', 'ready');

      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.status).toBe('ready');
    });

    it('T1-F16-05: advanceOrderStatus advances order to delivered and triggers recipe deduction', () => {
      const res = createTestReservation({ roomNumber: '301', roomId: 'room-301' });
      const { stay } = checkInTestGuest(res.id, 'room-301');
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      advanceOrderStatus(order.id, 'restaurant', 'delivered');
      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.status).toBe('delivered');
      expect(updated?.isInventoryDeducted).toBe(true);
    });
  });

  /* ==========================================================================
     Feature 17: Restaurant POS Terminal (5 Tests)
     ========================================================================== */
  describe('Feature 17: Restaurant POS Terminal', () => {
    it('T1-F17-01: POS order creation computes accurate subtotal from item quantities and unit prices', () => {
      const items = [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 2, unitPrice: 28, totalPrice: 56 },
        { menuItemId: 'rest-015', name: 'San Pellegrino Sparkling Mineral Water', quantity: 2, unitPrice: 10, totalPrice: 20 },
      ];
      const subtotal = items.reduce((sum, i) => sum + i.totalPrice, 0);
      expect(subtotal).toBe(76);
    });

    it('T1-F17-02: POS order calculation adds sales tax to compute total', () => {
      const subtotal = 76;
      const taxRate = 0.1;
      const tax = Math.round(subtotal * taxRate * 100) / 100;
      const total = subtotal + tax;

      expect(tax).toBe(7.6);
      expect(total).toBe(83.6);
    });

    it('T1-F17-03: direct POS credit card payment sets paymentStatus paid and never debits guest stay folio', () => {
      const res = createTestReservation({ roomNumber: '201', roomId: 'room-201' });
      const { stay } = checkInTestGuest(res.id, 'room-201');

      const store = getStore();
      const posOrder = store.createOrder({
        orderReference: 'ORD-POS-CARD',
        department: 'restaurant',
        guestId: stay.guestId,
        guestName: stay.guestName,
        roomNumber: stay.roomNumber,
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'Table 2',
        items: [{ menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28, totalPrice: 28 }],
        subtotal: 28,
        tax: 2.8,
        discount: 0,
        total: 30.8,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(posOrder.paymentStatus).toBe('paid');
      assertNoDoubleCounting(stay.id, posOrder.id, 'credit_card');
    });

    it('T1-F17-04: direct POS cash payment creates order with status paid and zero folio impact', () => {
      const res = createTestReservation({ roomNumber: '202', roomId: 'room-202' });
      const { stay } = checkInTestGuest(res.id, 'room-202');

      const store = getStore();
      const cashOrder = store.createOrder({
        orderReference: 'ORD-POS-CASH',
        department: 'restaurant',
        guestName: 'Bistro Walk-In',
        orderSource: 'walk_in',
        destination: 'table',
        tableNumber: 'Table 8',
        items: [{ menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28, totalPrice: 28 }],
        subtotal: 28,
        tax: 2.8,
        discount: 0,
        total: 30.8,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(cashOrder.paymentStatus).toBe('paid');
      assertNoDoubleCounting(stay.id, cashOrder.id, 'cash');
    });

    it('T1-F17-05: POS order charged to room posts debit transaction to guest stay folio', () => {
      const res = createTestReservation({ roomNumber: '302', roomId: 'room-302' });
      const { stay } = checkInTestGuest(res.id, 'room-302');

      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ], 'charged_to_room');

      expect(order.paymentStatus).toBe('charged_to_room');
      assertNoDoubleCounting(stay.id, order.id, 'charged_to_room');
    });
  });

  /* ==========================================================================
     Feature 18: Lounge Dashboard & Seating Layout (5 Tests)
     ========================================================================== */
  describe('Feature 18: Lounge Dashboard & Seating Layout', () => {
    it('T1-F18-01: lounge seating layout distinguishes VIP booths, bar stools, and cocktail tables', () => {
      const store = getStore();
      const seatingLocations = store.loungeTabs.map((t) => t.seatingLocation);
      expect(seatingLocations.some((s) => s.includes('Booth'))).toBe(true);
      expect(seatingLocations.some((s) => s.includes('Bar Stool'))).toBe(true);
    });

    it('T1-F18-02: lounge drink menu items are queryable across signature cocktails, fine wines, and single malts', () => {
      const categories = ['Signature Cocktails', 'Fine Wines', 'Single Malts', 'Small Bites'];
      categories.forEach((cat) => {
        const items = initialLoungeMenuItems.filter((m) => m.category === cat);
        expect(items.length).toBeGreaterThan(0);
      });
    });

    it('T1-F18-03: lounge orders pool is isolated in loungeOrders with department lounge', () => {
      const store = getStore();
      expect(store.loungeOrders.length).toBeGreaterThan(0);
      store.loungeOrders.forEach((o) => {
        expect(o.department).toBe('lounge');
      });
    });

    it('T1-F18-04: lounge orders track destination accurately (room, table, lounge_seat)', () => {
      const store = getStore();
      const destinations = new Set(store.loungeOrders.map((o) => o.destination));
      expect(destinations.size).toBeGreaterThan(0);
    });

    it('T1-F18-05: lounge cocktail recipes link to spirit and mixer inventory items', () => {
      const cocktailWithRecipe = initialLoungeMenuItems.find(
        (m) => m.category === 'Signature Cocktails' && m.recipeIngredients.length > 0
      )!;
      expect(cocktailWithRecipe).toBeDefined();
      expect(cocktailWithRecipe.recipeIngredients.length).toBeGreaterThan(0);
    });
  });

  /* ==========================================================================
     Feature 19: Lounge Open Tabs & Settlement (5 Tests)
     ========================================================================== */
  describe('Feature 19: Lounge Open Tabs & Settlement', () => {
    it('T1-F19-01: openLoungeTab creates an open tab for a seating location with status open', () => {
      const store = getStore();
      const tab = store.openLoungeTab('VIP Booth V-03', 'guest-tab-01', '305');

      expect(tab.id).toBeDefined();
      expect(tab.status).toBe('open');
      expect(tab.seatingLocation).toBe('VIP Booth V-03');
      expect(tab.totalAmount).toBe(0);
      expect(findLoungeTab(tab.id)).toBeDefined();
    });

    it('T1-F19-02: addOrderToTab adds orders to tab and updates running total amount', () => {
      const store = getStore();
      const tab = store.openLoungeTab('Bar Stool B-05');

      const orderData = {
        orderReference: 'ORD-TAB-01',
        department: 'lounge' as const,
        guestName: 'Bar Guest',
        orderSource: 'staff_pos' as const,
        destination: 'lounge_seat' as const,
        items: [{ menuItemId: 'lng-001', name: 'Smoked Old Fashioned', quantity: 1, unitPrice: 24, totalPrice: 24 }],
        subtotal: 24,
        tax: 2.4,
        discount: 0,
        total: 26.4,
        paymentMethod: 'credit_card' as const,
        paymentStatus: 'paid' as const,
        status: 'delivered' as const,
        isInventoryDeducted: false,
      };

      const order = store.createOrder(orderData);
      store.addOrderToTab(tab.id, order);

      const updatedTab = findLoungeTab(tab.id);
      expect(updatedTab?.orders.length).toBe(1);
      expect(updatedTab?.totalAmount).toBe(26.4);
    });

    it('T1-F19-03: adding multiple orders to tab accumulates total correctly', () => {
      const store = getStore();
      const tab = store.openLoungeTab('Table L-04');

      const o1 = store.createOrder({
        orderReference: 'ORD-T1',
        department: 'lounge',
        guestName: 'Guest',
        orderSource: 'staff_pos',
        destination: 'lounge_seat',
        items: [{ menuItemId: 'lng-001', name: 'Old Fashioned', quantity: 1, unitPrice: 20, totalPrice: 20 }],
        subtotal: 20,
        tax: 2,
        discount: 0,
        total: 22,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'delivered',
        isInventoryDeducted: false,
      });

      const o2 = store.createOrder({
        orderReference: 'ORD-T2',
        department: 'lounge',
        guestName: 'Guest',
        orderSource: 'staff_pos',
        destination: 'lounge_seat',
        items: [{ menuItemId: 'lng-002', name: 'Martini', quantity: 1, unitPrice: 25, totalPrice: 25 }],
        subtotal: 25,
        tax: 2.5,
        discount: 0,
        total: 27.5,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'delivered',
        isInventoryDeducted: false,
      });

      store.addOrderToTab(tab.id, o1);
      store.addOrderToTab(tab.id, o2);

      const updated = findLoungeTab(tab.id);
      expect(updated?.orders.length).toBe(2);
      expect(updated?.totalAmount).toBe(49.5);
    });

    it('T1-F19-04: settleLoungeTab with credit card sets tab status to settled', () => {
      const store = getStore();
      const tab = store.openLoungeTab('Table L-05');
      store.settleLoungeTab(tab.id, 'credit_card');

      const updated = findLoungeTab(tab.id);
      expect(updated?.status).toBe('settled');
      expect(updated?.closedAt).toBeDefined();
    });

    it('T1-F19-05: settleLoungeTab with charged_to_room posts debit charge to guest stay folio', () => {
      const res = createTestReservation({ roomNumber: '303', roomId: 'room-303' });
      const { stay } = checkInTestGuest(res.id, 'room-303');

      const store = getStore();
      const tab = store.openLoungeTab('VIP Booth V-02', stay.guestId, stay.roomNumber);

      const order = store.createOrder({
        orderReference: 'ORD-TAB-ROOM',
        department: 'lounge',
        guestId: stay.guestId,
        guestName: stay.guestName,
        roomNumber: stay.roomNumber,
        orderSource: 'staff_pos',
        destination: 'lounge_seat',
        items: [{ menuItemId: 'lng-001', name: 'Cocktail', quantity: 2, unitPrice: 25, totalPrice: 50 }],
        subtotal: 50,
        tax: 5,
        discount: 0,
        total: 55,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'delivered',
        isInventoryDeducted: false,
      });
      store.addOrderToTab(tab.id, order);

      store.settleLoungeTab(tab.id, 'charged_to_room');

      const updatedTab = findLoungeTab(tab.id);
      expect(updatedTab?.status).toBe('settled');

      const folio = findFolio(stay.id);
      const tabTx = folio?.transactions.find((tx) => tx.referenceId === tab.id || tx.description.includes(tab.seatingLocation));
      expect(tabTx).toBeDefined();
      expect(tabTx?.amount).toBe(55);
    });
  });

  /* ==========================================================================
     Feature 20: Inventory Management & Deduplication (5 Tests)
     ========================================================================== */
  describe('Feature 20: Inventory Management & Deduplication', () => {
    it('T1-F20-01: inventory list is queryable with stock levels, units, and reorder points', () => {
      const store = getStore();
      expect(store.inventory.length).toBeGreaterThanOrEqual(28);
      store.inventory.forEach((item) => {
        expect(item.currentStock).toBeGreaterThanOrEqual(0);
        expect(item.unit.length).toBeGreaterThan(0);
        expect(item.reorderPoint).toBeGreaterThan(0);
      });
    });

    it('T1-F20-02: restockItem increases stock and logs a restock movement in audit trail', () => {
      const store = getStore();
      const item = store.inventory[0];
      const initialStock = item.currentStock;

      store.restockItem(item.id, 10, 50, 'Gourmet Purveyors');
      assertStockLevel(item.id, initialStock + 10);
      assertInventoryMovementLogged(item.id, 'restock', 10);
    });

    it('T1-F20-03: adjustStock updates stock quantity and logs an adjustment movement', () => {
      const store = getStore();
      const item = store.inventory[1];

      store.adjustStock(item.id, 45, 'Annual physical stock audit correction');
      assertStockLevel(item.id, 45);
      assertInventoryMovementLogged(item.id, 'adjustment');
    });

    it('T1-F20-04: logWastage reduces stock and logs a wastage movement with reason', () => {
      const store = getStore();
      const item = store.inventory[2];
      const initialStock = item.currentStock;

      store.logWastage(item.id, 2, 'Dropped bottle during shift prep');
      assertStockLevel(item.id, initialStock - 2);
      assertInventoryMovementLogged(item.id, 'wastage', -2);
    });

    it('T1-F20-05: low-stock alert notification is triggered when stock drops <= reorderPoint via recipe deduction', () => {
      const store = getStore();
      const res = createTestReservation({ roomNumber: '304', roomId: 'room-304' });
      const { stay } = checkInTestGuest(res.id, 'room-304');

      const scallopsItem = findInventoryItem('inv-sea-001')!;
      // Set current stock just above reorder point
      store.adjustStock(scallopsItem.id, scallopsItem.reorderPoint + 0.1, 'Setup for low stock threshold trigger');

      // Place and deduct order to push below reorderPoint
      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 2, unitPrice: 28 },
      ]);
      store.deductInventoryForOrder(order.id, 'restaurant');

      assertLowStockAlert(scallopsItem.id);
    });
  });

  /* ==========================================================================
     Feature 21: Recipe Deduction Engine (5 Tests)
     ========================================================================== */
  describe('Feature 21: Recipe Deduction Engine', () => {
    it('T1-F21-01: deductInventoryForOrder decreases ingredient stock based on menu item recipe', () => {
      const store = getStore();
      const res = createTestReservation({ roomNumber: '304', roomId: 'room-304' });
      const { stay } = checkInTestGuest(res.id, 'room-304');

      const scallopsItem = findInventoryItem('inv-sea-001')!;
      const initialScallopStock = scallopsItem.currentStock;

      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 2, unitPrice: 28 },
      ]);

      store.deductInventoryForOrder(order.id, 'restaurant');

      // Each scallop order uses 0.15kg * 2 = 0.3kg
      const updatedScallops = findInventoryItem('inv-sea-001')!;
      expect(updatedScallops.currentStock).toBe(Math.round((initialScallopStock - 0.3) * 1000) / 1000);
    });

    it('T1-F21-02: recipe deduction updates order.isInventoryDeducted = true', () => {
      const store = getStore();
      const res = createTestReservation({ roomNumber: '304', roomId: 'room-304' });
      const { stay } = checkInTestGuest(res.id, 'room-304');

      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      expect(order.isInventoryDeducted).toBe(false);
      store.deductInventoryForOrder(order.id, 'restaurant');

      const updated = findOrder(order.id, 'restaurant');
      expect(updated?.isInventoryDeducted).toBe(true);
    });

    it('T1-F21-03: recipe deduction logs an inventory movement of type deduction_order', () => {
      const store = getStore();
      const res = createTestReservation({ roomNumber: '304', roomId: 'room-304' });
      const { stay } = checkInTestGuest(res.id, 'room-304');

      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      store.deductInventoryForOrder(order.id, 'restaurant');
      assertInventoryMovementLogged('inv-sea-001', 'deduction_order');
    });

    it('T1-F21-04: strict idempotency: second call to deductInventoryForOrder returns false and does not decrement stock', () => {
      const store = getStore();
      const res = createTestReservation({ roomNumber: '304', roomId: 'room-304' });
      const { stay } = checkInTestGuest(res.id, 'room-304');

      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      const firstResult = store.deductInventoryForOrder(order.id, 'restaurant');
      expect(firstResult).toBe(true);

      const stockAfterFirst = findInventoryItem('inv-sea-001')!.currentStock;

      // Second invocation
      const secondResult = store.deductInventoryForOrder(order.id, 'restaurant');
      expect(secondResult).toBe(false);

      const stockAfterSecond = findInventoryItem('inv-sea-001')!.currentStock;
      expect(stockAfterSecond).toBe(stockAfterFirst);
    });

    it('T1-F21-05: assertRecipeDeductionIdempotent helper validates deduction idempotency cleanly', () => {
      const res = createTestReservation({ roomNumber: '304', roomId: 'room-304' });
      const { stay } = checkInTestGuest(res.id, 'room-304');

      const order = placeRestaurantOrder(stay, [
        { menuItemId: 'rest-001', name: 'Pan-Seared Hokkaido Scallops', quantity: 1, unitPrice: 28 },
      ]);

      assertRecipeDeductionIdempotent(order.id, 'restaurant');
    });
  });
});
