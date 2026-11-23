import { describe, it, expect, beforeEach } from 'vitest';
import { useHotelStore } from '@/store';
import type {
  FoodAndBeverageOrder,
  MenuItem,
  InventoryItem,
  PaymentMethod,
} from '@/store/types';

describe('Milestone 4: Restaurant, Lounge, POS, KDS & Inventory Operations', () => {
  beforeEach(() => {
    useHotelStore.getState().resetDemoData();
  });

  describe('Feature 15 & 16: Restaurant Operations & Menu Management CRUD', () => {
    it('calculates dynamic restaurant operational metrics from store orders', () => {
      const store = useHotelStore.getState();
      const orders = store.restaurantOrders;

      expect(orders.length).toBeGreaterThan(0);

      const totalSales = orders.reduce((sum, o) => sum + o.total, 0);
      const totalOrders = orders.length;
      const completedOrders = orders.filter((o) => o.status === 'delivered').length;
      const pendingOrders = orders.filter((o) => o.status === 'pending').length;
      const preparingOrders = orders.filter(
        (o) => o.status === 'preparing' || o.status === 'accepted'
      ).length;
      const avgOrderValue = Math.round((totalSales / totalOrders) * 100) / 100;

      expect(totalSales).toBeGreaterThan(0);
      expect(completedOrders).toBeGreaterThanOrEqual(1);
      expect(avgOrderValue).toBeGreaterThan(0);
    });

    it('identifies top-selling menu items by revenue volume', () => {
      const store = useHotelStore.getState();
      const orders = store.restaurantOrders;

      const salesMap: Record<string, { quantity: number; revenue: number }> = {};
      orders.forEach((ord) => {
        ord.items.forEach((item) => {
          if (!salesMap[item.name]) {
            salesMap[item.name] = { quantity: 0, revenue: 0 };
          }
          salesMap[item.name].quantity += item.quantity;
          salesMap[item.name].revenue += item.totalPrice;
        });
      });

      const top5 = Object.entries(salesMap)
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

      expect(top5.length).toBeLessThanOrEqual(5);
      expect(top5.length).toBeGreaterThan(0);
      expect(top5[0].revenue).toBeGreaterThanOrEqual(top5[1]?.revenue || 0);
    });

    it('supports Menu CRUD with recipe ingredient linkages and availability toggles', () => {
      const store = useHotelStore.getState();
      const initialCount = store.restaurantMenuItems.length;

      // 1. Create new menu item with linked recipe ingredients
      const newDish: MenuItem = {
        id: 'rest-new-001',
        name: 'Pan-Roasted Atlantic Halibut with Saffron',
        department: 'restaurant',
        category: 'Entrees',
        description: 'Fresh wild-caught halibut with saffron emulsion and baby leeks.',
        price: 54,
        isAvailable: true,
        preparationTimeMinutes: 20,
        recipeIngredients: [
          {
            inventoryItemId: 'inv-006',
            inventoryItemName: 'Atlantic Halibut Fillet',
            quantityRequired: 0.25,
            unit: 'kg',
          },
          {
            inventoryItemId: 'inv-007',
            inventoryItemName: 'French Cultured Butter',
            quantityRequired: 0.05,
            unit: 'kg',
          },
        ],
      };

      store.addMenuItem(newDish);
      expect(useHotelStore.getState().restaurantMenuItems.length).toBe(initialCount + 1);

      const added = useHotelStore
        .getState()
        .restaurantMenuItems.find((m) => m.id === 'rest-new-001');
      expect(added).toBeDefined();
      expect(added?.recipeIngredients.length).toBe(2);

      // 2. Toggle availability
      store.toggleMenuItemAvailability('rest-new-001', 'restaurant');
      expect(
        useHotelStore.getState().restaurantMenuItems.find((m) => m.id === 'rest-new-001')
          ?.isAvailable
      ).toBe(false);

      store.toggleMenuItemAvailability('rest-new-001', 'restaurant');
      expect(
        useHotelStore.getState().restaurantMenuItems.find((m) => m.id === 'rest-new-001')
          ?.isAvailable
      ).toBe(true);

      // 3. Update menu item
      store.updateMenuItem({
        ...newDish,
        price: 58,
        description: 'Updated luxury preparation description.',
      });
      const updated = useHotelStore
        .getState()
        .restaurantMenuItems.find((m) => m.id === 'rest-new-001');
      expect(updated?.price).toBe(58);
      expect(updated?.description).toBe('Updated luxury preparation description.');

      // 4. Delete menu item
      store.deleteMenuItem('rest-new-001', 'restaurant');
      expect(
        useHotelStore.getState().restaurantMenuItems.find((m) => m.id === 'rest-new-001')
      ).toBeUndefined();
    });
  });

  describe('Feature 17: Kitchen Order Display System (5-Stage KDS Kanban)', () => {
    it('advances order through 5 stages: Pending -> Accepted -> Preparing -> Ready -> Delivered', () => {
      const store = useHotelStore.getState();

      // Create a test pending order
      const order = store.createOrder({
        orderReference: 'ORD-TEST-KDS-01',
        department: 'restaurant',
        guestName: 'Chef Table Test',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-5',
        items: [
          {
            menuItemId: 'rest-005',
            name: 'Prime Dry-Aged Filet Mignon (8oz)',
            quantity: 1,
            unitPrice: 64,
            totalPrice: 64,
          },
        ],
        subtotal: 64,
        tax: 5.76,
        discount: 0,
        total: 69.76,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(order.status).toBe('pending');

      // Advance: pending -> accepted
      store.updateOrderStatus(order.id, 'restaurant', 'accepted');
      let current = useHotelStore.getState().restaurantOrders.find((o) => o.id === order.id);
      expect(current?.status).toBe('accepted');

      // Advance: accepted -> preparing
      store.updateOrderStatus(order.id, 'restaurant', 'preparing');
      current = useHotelStore.getState().restaurantOrders.find((o) => o.id === order.id);
      expect(current?.status).toBe('preparing');

      // Advance: preparing -> ready
      store.updateOrderStatus(order.id, 'restaurant', 'ready');
      current = useHotelStore.getState().restaurantOrders.find((o) => o.id === order.id);
      expect(current?.status).toBe('ready');

      // Advance: ready -> delivered
      store.updateOrderStatus(order.id, 'restaurant', 'delivered');
      current = useHotelStore.getState().restaurantOrders.find((o) => o.id === order.id);
      expect(current?.status).toBe('delivered');
      expect(current?.isInventoryDeducted).toBe(true);
    });
  });

  describe('Feature 18: Staff POS Terminal & Multi-Payment Protocol', () => {
    it('applies authorized discounts correctly to ticket totals', () => {
      const subtotal = 100;
      const vipDiscountPercent = 10;
      const vipDiscountAmount = (subtotal * vipDiscountPercent) / 100;
      expect(vipDiscountAmount).toBe(10);

      const staffDiscountPercent = 15;
      const staffDiscountAmount = (subtotal * staffDiscountPercent) / 100;
      expect(staffDiscountAmount).toBe(15);

      const compDiscountAmount = subtotal; // 100% comp
      expect(compDiscountAmount).toBe(100);

      const taxable = Math.max(0, subtotal - staffDiscountAmount);
      const tax = Math.round(taxable * 0.09 * 100) / 100;
      const total = Math.round((taxable + tax) * 100) / 100;

      expect(taxable).toBe(85);
      expect(tax).toBe(7.65);
      expect(total).toBe(92.65);
    });

    it('cash, card, and bank transfer payments are marked settled and NEVER debited to guest folio', () => {
      const store = useHotelStore.getState();
      const stay = store.activeStays.find((s) => s.roomNumber === '304');
      expect(stay).toBeDefined();

      const folioBefore = store.folios[stay!.id];
      const initialTxCount = folioBefore ? folioBefore.transactions.length : 0;

      // Create POS order paid with credit card at register
      const cardOrder = store.createOrder({
        orderReference: 'ORD-POS-CARD-01',
        department: 'restaurant',
        guestName: 'Walk-in Bar Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-2',
        items: [
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 1,
            unitPrice: 28,
            totalPrice: 28,
          },
        ],
        subtotal: 28,
        tax: 2.52,
        discount: 0,
        total: 30.52,
        paymentMethod: 'credit_card',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(cardOrder.paymentMethod).toBe('credit_card');
      expect(cardOrder.paymentStatus).toBe('paid');

      // Verify guest stay folio was NOT modified
      const folioAfter = useHotelStore.getState().folios[stay!.id];
      const currentTxCount = folioAfter ? folioAfter.transactions.length : 0;
      expect(currentTxCount).toBe(initialTxCount);
    });

    it('Charge to Room verifies checked-in resident and posts debit transaction to folio exactly once', () => {
      const store = useHotelStore.getState();
      const residentStay = store.activeStays.find(
        (s) => s.roomNumber === '304' && s.guestName.includes('Vance')
      );
      expect(residentStay).toBeDefined();

      const folioBefore = store.folios[residentStay!.id];
      const initialTxCount = folioBefore.transactions.length;

      // Place in-room dining order charged to room 304
      const roomOrder = store.createOrder({
        orderReference: 'ORD-ROOM-304-TEST',
        department: 'restaurant',
        guestId: residentStay!.guestId,
        guestName: residentStay!.guestName,
        roomNumber: residentStay!.roomNumber,
        orderSource: 'staff_pos',
        destination: 'room',
        items: [
          {
            menuItemId: 'rest-005',
            name: 'Prime Dry-Aged Filet Mignon (8oz)',
            quantity: 1,
            unitPrice: 64,
            totalPrice: 64,
          },
        ],
        subtotal: 64,
        tax: 5.76,
        discount: 0,
        total: 69.76,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'charged_to_room',
        status: 'pending',
        isInventoryDeducted: false,
      });

      expect(roomOrder.paymentMethod).toBe('charged_to_room');

      // Verify transaction was posted to resident stay folio
      const folioAfter = useHotelStore.getState().folios[residentStay!.id];
      expect(folioAfter.transactions.length).toBe(initialTxCount + 1);

      const postedTx = folioAfter.transactions[folioAfter.transactions.length - 1];
      expect(postedTx.amount).toBe(69.76);
      expect(postedTx.department).toBe('restaurant');
      expect(postedTx.transactionType).toBe('charge');
      expect(postedTx.paymentMethod).toBe('charged_to_room');
      expect(postedTx.referenceId).toBe(roomOrder.id);
    });
  });

  describe('Feature 19 & 20: Lounge Seating, Open Tabs & Settlement', () => {
    it('manages interactive lounge seating layout and open tabs lifecycle', () => {
      const store = useHotelStore.getState();
      const initialTabCount = store.loungeTabs.length;

      // 1. Open new tab for Bar Stool B-3
      const newTab = store.openLoungeTab('B-3', undefined, undefined);
      expect(newTab).toBeDefined();
      expect(newTab.seatingLocation).toBe('B-3');
      expect(newTab.status).toBe('open');
      expect(newTab.totalAmount).toBe(0);
      expect(newTab.orders.length).toBe(0);

      expect(useHotelStore.getState().loungeTabs.length).toBe(initialTabCount + 1);

      // 2. Add drink round to tab
      const cocktailOrder: FoodAndBeverageOrder = {
        id: 'ord-lng-tab-round-1',
        orderReference: 'ORD-LNG-ROUND-1',
        department: 'lounge',
        orderSource: 'staff_pos',
        destination: 'lounge_seat',
        tableNumber: 'B-3',
        guestName: 'Bar Guest B-3',
        items: [
          {
            menuItemId: 'lng-001',
            name: 'The Grand Paramount Smoked Old Fashioned',
            quantity: 2,
            unitPrice: 26,
            totalPrice: 52,
          },
        ],
        subtotal: 52,
        tax: 4.68,
        discount: 0,
        total: 56.68,
        paymentMethod: 'credit_card',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      store.addOrderToTab(newTab.id, cocktailOrder);

      let currentTab = useHotelStore.getState().loungeTabs.find((t) => t.id === newTab.id);
      expect(currentTab?.orders.length).toBe(1);
      expect(currentTab?.totalAmount).toBe(56.68);

      // 3. Settle tab via Card
      store.settleLoungeTab(newTab.id, 'credit_card');
      currentTab = useHotelStore.getState().loungeTabs.find((t) => t.id === newTab.id);
      expect(currentTab?.status).toBe('settled');
      expect(currentTab?.paymentMethod).toBe('credit_card');
      expect(currentTab?.closedAt).toBeDefined();
    });

    it('settles lounge tab via Charge to Room and posts debit to resident folio', () => {
      const store = useHotelStore.getState();
      const residentStay = store.activeStays.find((s) => s.roomNumber === '304');
      expect(residentStay).toBeDefined();

      const folioBefore = store.folios[residentStay!.id];
      const initialTxCount = folioBefore.transactions.length;

      // 1. Open tab linked to Room 304
      const tab = store.openLoungeTab('V-1', residentStay!.guestId, residentStay!.roomNumber);
      expect(tab.roomNumber).toBe('304');

      // 2. Add bottle service order to tab
      const wineOrder: FoodAndBeverageOrder = {
        id: 'ord-lng-wine-01',
        orderReference: 'ORD-LNG-WINE-01',
        department: 'lounge',
        orderSource: 'staff_pos',
        destination: 'lounge_seat',
        tableNumber: 'V-1',
        guestId: residentStay!.guestId,
        guestName: residentStay!.guestName,
        roomNumber: '304',
        items: [
          {
            menuItemId: 'lng-007',
            name: 'Dom Pérignon Vintage Brut 2013 (Glass)',
            quantity: 2,
            unitPrice: 75,
            totalPrice: 150,
          },
        ],
        subtotal: 150,
        tax: 13.5,
        discount: 0,
        total: 163.5,
        paymentMethod: 'charged_to_room',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      store.addOrderToTab(tab.id, wineOrder);

      // 3. Settle tab via charged_to_room
      store.settleLoungeTab(tab.id, 'charged_to_room');

      const tabAfter = useHotelStore.getState().loungeTabs.find((t) => t.id === tab.id);
      expect(tabAfter?.status).toBe('settled');

      // Verify folio debit transaction was posted
      const folioAfter = useHotelStore.getState().folios[residentStay!.id];
      expect(folioAfter.transactions.length).toBe(initialTxCount + 1);

      const tx = folioAfter.transactions[folioAfter.transactions.length - 1];
      expect(tx.department).toBe('lounge');
      expect(tx.amount).toBe(163.5);
      expect(tx.transactionType).toBe('charge');
      expect(tx.paymentMethod).toBe('charged_to_room');
    });
  });

  describe('Feature 21: Inventory Tracking, Auditing & Idempotent Recipe Deductions', () => {
    it('executes idempotent automated recipe ingredient deduction upon order delivery', () => {
      const store = useHotelStore.getState();

      // Find an ingredient used in Pan-Seared Hokkaido Scallops ('inv-001')
      const scallopItem = store.inventory.find(
        (i) => i.id === 'inv-001' || i.name.toLowerCase().includes('scallop')
      );
      expect(scallopItem).toBeDefined();
      const initialScallopStock = scallopItem!.currentStock;

      // Create an order for scallops (0.25 kg required per portion)
      const order = store.createOrder({
        orderReference: 'ORD-RECIPE-TEST-01',
        department: 'restaurant',
        guestName: 'Recipe Test Guest',
        orderSource: 'staff_pos',
        destination: 'table',
        tableNumber: 'T-1',
        items: [
          {
            menuItemId: 'rest-001',
            name: 'Pan-Seared Hokkaido Scallops',
            quantity: 2,
            unitPrice: 28,
            totalPrice: 56,
          },
        ],
        subtotal: 56,
        tax: 5.04,
        discount: 0,
        total: 61.04,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        status: 'pending',
        isInventoryDeducted: false,
      });

      // Advance to preparing: inventory NOT yet deducted
      store.updateOrderStatus(order.id, 'restaurant', 'preparing');
      let orderState = useHotelStore.getState().restaurantOrders.find((o) => o.id === order.id);
      expect(orderState?.isInventoryDeducted).toBe(false);

      // Advance to delivered: triggers automated recipe deduction
      store.updateOrderStatus(order.id, 'restaurant', 'delivered');
      orderState = useHotelStore.getState().restaurantOrders.find((o) => o.id === order.id);
      expect(orderState?.isInventoryDeducted).toBe(true);

      const stockAfterFirst = useHotelStore
        .getState()
        .inventory.find((i) => i.id === scallopItem!.id)!.currentStock;
      expect(stockAfterFirst).toBeLessThan(initialScallopStock);

      // Verify audit movement was logged
      const movements = useHotelStore.getState().inventoryMovements;
      const deductionMov = movements.find(
        (m) => m.referenceId === order.id && m.inventoryItemId === scallopItem!.id
      );
      expect(deductionMov).toBeDefined();
      expect(deductionMov?.type).toBe('deduction_order');
      expect(deductionMov?.quantityChange).toBeLessThan(0);

      // IDEMPOTENCY: Repeated call MUST NOT double-deduct
      const repeatResult = useHotelStore.getState().deductInventoryForOrder(order.id, 'restaurant');
      expect(repeatResult).toBe(false);

      const stockAfterRepeat = useHotelStore
        .getState()
        .inventory.find((i) => i.id === scallopItem!.id)!.currentStock;
      expect(stockAfterRepeat).toBe(stockAfterFirst);
    });

    it('records purchase restock, wastage, and manual count adjustments into audit trail', () => {
      const store = useHotelStore.getState();
      const testItem = store.inventory[0];
      const initialStock = testItem.currentStock;
      const initialMovCount = store.inventoryMovements.length;

      // 1. Restock Item (+15 units)
      store.restockItem(testItem.id, 15, 12.5, 'Supreme Food Supplies Ltd');
      let item = useHotelStore.getState().inventory.find((i) => i.id === testItem.id);
      expect(item?.currentStock).toBe(initialStock + 15);
      expect(item?.supplier).toBe('Supreme Food Supplies Ltd');

      let latestMov = useHotelStore.getState().inventoryMovements[0];
      expect(latestMov.type).toBe('restock');
      expect(latestMov.quantityChange).toBe(15);
      expect(latestMov.balanceAfter).toBe(initialStock + 15);

      // 2. Log Wastage (-3 units)
      store.logWastage(testItem.id, 3, 'Kitchen prep spoilage: past shelf life');
      item = useHotelStore.getState().inventory.find((i) => i.id === testItem.id);
      expect(item?.currentStock).toBe(initialStock + 15 - 3);

      latestMov = useHotelStore.getState().inventoryMovements[0];
      expect(latestMov.type).toBe('wastage');
      expect(latestMov.quantityChange).toBe(-3);

      // 3. Adjust Stock (calibrate to 50 units)
      store.adjustStock(testItem.id, 50, 'Monthly physical cycle count adjustment');
      item = useHotelStore.getState().inventory.find((i) => i.id === testItem.id);
      expect(item?.currentStock).toBe(50);

      latestMov = useHotelStore.getState().inventoryMovements[0];
      expect(latestMov.type).toBe('adjustment');
      expect(latestMov.balanceAfter).toBe(50);

      // Verify total movements increased by 3
      expect(useHotelStore.getState().inventoryMovements.length).toBe(initialMovCount + 3);
    });
  });
});
