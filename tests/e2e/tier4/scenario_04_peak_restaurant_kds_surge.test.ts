/**
 * Tier 4 - Scenario 04: Peak Dinner Rush KDS & Inventory Surge
 * Path: tests/e2e/tier4/scenario_04_peak_restaurant_kds_surge.test.ts
 *
 * Description from TEST_INFRA.md:
 * 6 simultaneous table orders placed -> KDS Kanban advances 5 stages
 * (Pending -> Accepted -> Preparing -> Ready -> Delivered) ->
 * Recipe ingredients (beef, salmon, truffle) deducted idempotently.
 * Features: F15-F17, F20, F21
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { OrderPreparationStatus, FoodAndBeverageOrder } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findOrder,
  findInventoryItem,
  advanceOrderStatus,
} from '../helpers/testHarness';
import {
  assertRecipeDeductionIdempotent,
  assertStockLevel,
  assertInventoryMovementLogged,
} from '../helpers/inventoryAsserts';

describe('Tier 4 - Scenario 04: Peak Dinner Rush KDS & Inventory Surge', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should successfully advance 6 simultaneous orders through 5 KDS stages and deduct inventory idempotently', async () => {
    const store = getStore();

    // 1. Snapshot initial inventory levels for key ingredients
    const beefItem = findInventoryItem('inv-meat-002'); // Prime Beef Tenderloin
    const truffleOilItem = findInventoryItem('inv-dry-002'); // Black Truffle Oil
    const seaBassItem = findInventoryItem('inv-sea-003'); // Chilean Sea Bass

    expect(beefItem, 'Prime Beef Tenderloin must exist').toBeDefined();
    expect(truffleOilItem, 'Black Truffle Oil must exist').toBeDefined();
    expect(seaBassItem, 'Chilean Sea Bass must exist').toBeDefined();

    const initialBeefStock = beefItem!.currentStock;
    const initialTruffleStock = truffleOilItem!.currentStock;
    const initialSeaBassStock = seaBassItem!.currentStock;

    // 2. Peak Dinner Rush: 6 simultaneous dining table orders are placed
    const ordersData: Array<Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'>> = [
      // Table 1: Filet Mignon (uses 0.25kg beef, 0.01L truffle oil)
      {
        orderReference: 'ORD-RUSH-T1',
        department: 'restaurant',
        guestName: 'Dining Table 1',
        tableNumber: 'Table 1',
        orderSource: 'staff_pos',
        destination: 'table',
        items: [
          { menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64, totalPrice: 64 },
        ],
        subtotal: 64,
        tax: 5.76,
        discount: 0,
        total: 69.76,
        paymentMethod: 'credit_card',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      },
      // Table 2: Black Truffle Tagliolini (uses 0.02L truffle oil)
      {
        orderReference: 'ORD-RUSH-T2',
        department: 'restaurant',
        guestName: 'Dining Table 2',
        tableNumber: 'Table 2',
        orderSource: 'staff_pos',
        destination: 'table',
        items: [
          { menuItemId: 'rest-008', name: 'Handmade Black Truffle Tagliolini', quantity: 1, unitPrice: 42, totalPrice: 42 },
        ],
        subtotal: 42,
        tax: 3.78,
        discount: 0,
        total: 45.78,
        paymentMethod: 'credit_card',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      },
      // Table 3: Chilean Sea Bass (uses 0.22kg sea bass)
      {
        orderReference: 'ORD-RUSH-T3',
        department: 'restaurant',
        guestName: 'Dining Table 3',
        tableNumber: 'Table 3',
        orderSource: 'staff_pos',
        destination: 'table',
        items: [
          { menuItemId: 'rest-006', name: 'Chilean Sea Bass en Papillote', quantity: 1, unitPrice: 58, totalPrice: 58 },
        ],
        subtotal: 58,
        tax: 5.22,
        discount: 0,
        total: 63.22,
        paymentMethod: 'credit_card',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      },
      // Table 4: Filet Mignon + Truffle Tagliolini (uses 0.25kg beef, 0.03L truffle oil)
      {
        orderReference: 'ORD-RUSH-T4',
        department: 'restaurant',
        guestName: 'Dining Table 4',
        tableNumber: 'Table 4',
        orderSource: 'staff_pos',
        destination: 'table',
        items: [
          { menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64, totalPrice: 64 },
          { menuItemId: 'rest-008', name: 'Handmade Black Truffle Tagliolini', quantity: 1, unitPrice: 42, totalPrice: 42 },
        ],
        subtotal: 106,
        tax: 9.54,
        discount: 0,
        total: 115.54,
        paymentMethod: 'credit_card',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      },
      // Table 5: Truffled Burrata + Filet Mignon (uses 0.25kg beef, 0.025L truffle oil)
      {
        orderReference: 'ORD-RUSH-T5',
        department: 'restaurant',
        guestName: 'Dining Table 5',
        tableNumber: 'Table 5',
        orderSource: 'staff_pos',
        destination: 'table',
        items: [
          { menuItemId: 'rest-003', name: 'Truffled Burrata Pugliese', quantity: 1, unitPrice: 24, totalPrice: 24 },
          { menuItemId: 'rest-005', name: 'Prime Dry-Aged Filet Mignon (8oz)', quantity: 1, unitPrice: 64, totalPrice: 64 },
        ],
        subtotal: 88,
        tax: 7.92,
        discount: 0,
        total: 95.92,
        paymentMethod: 'credit_card',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      },
      // Table 6: Chilean Sea Bass x2 (uses 0.44kg sea bass)
      {
        orderReference: 'ORD-RUSH-T6',
        department: 'restaurant',
        guestName: 'Dining Table 6',
        tableNumber: 'Table 6',
        orderSource: 'staff_pos',
        destination: 'table',
        items: [
          { menuItemId: 'rest-006', name: 'Chilean Sea Bass en Papillote', quantity: 2, unitPrice: 58, totalPrice: 116 },
        ],
        subtotal: 116,
        tax: 10.44,
        discount: 0,
        total: 126.44,
        paymentMethod: 'credit_card',
        paymentStatus: 'pending',
        status: 'pending',
        isInventoryDeducted: false,
      },
    ];

    const createdOrders: FoodAndBeverageOrder[] = [];
    for (const data of ordersData) {
      createdOrders.push(store.createOrder(data));
      await new Promise((resolve) => setTimeout(resolve, 3));
    }
    expect(createdOrders.length).toBe(6);

    // Verify all 6 orders start at 'pending'
    createdOrders.forEach((ord) => {
      const liveOrder = findOrder(ord.id, 'restaurant');
      expect(liveOrder?.status).toBe('pending');
      expect(liveOrder?.isInventoryDeducted).toBe(false);
    });

    // 3. KDS Kanban 5-Stage Progression across all orders:
    // Stages: pending -> accepted -> preparing -> ready -> delivered
    // Note: Advancing to 'ready'/'delivered' automatically triggers idempotent recipe deduction in store
    const kdsStages: OrderPreparationStatus[] = ['accepted', 'preparing', 'ready', 'delivered'];

    for (const stage of kdsStages) {
      for (const ord of createdOrders) {
        store.updateOrderStatus(ord.id, 'restaurant', stage);
        const liveOrder = findOrder(ord.id, 'restaurant');
        expect(liveOrder?.status).toBe(stage);
      }
    }

    // 4. Verify all orders have isInventoryDeducted = true upon reaching delivered status
    for (const ord of createdOrders) {
      const deliveredOrder = findOrder(ord.id, 'restaurant');
      expect(deliveredOrder?.status).toBe('delivered');
      expect(deliveredOrder?.isInventoryDeducted).toBe(true);
    }

    // 5. Calculate expected cumulative deductions:
    // Filet Mignon count across orders: T1 (1) + T4 (1) + T5 (1) = 3 -> 3 * 0.25kg = 0.75kg beef
    const expectedBeefDeduction = 0.75;
    // Chilean Sea Bass count across orders: T3 (1) + T6 (2) = 3 -> 3 * 0.22kg = 0.66kg sea bass
    const expectedSeaBassDeduction = 0.66;
    // Truffle oil:
    // T1: 0.01L
    // T2: 0.02L
    // T4: 0.01L (filet) + 0.02L (pasta) = 0.03L
    // T5: 0.015L (burrata) + 0.01L (filet) = 0.025L
    // Total truffle oil = 0.01 + 0.02 + 0.03 + 0.025 = 0.085L
    const expectedTruffleDeduction = 0.085;

    const finalBeef = findInventoryItem('inv-meat-002');
    const finalTruffle = findInventoryItem('inv-dry-002');
    const finalSeaBass = findInventoryItem('inv-sea-003');

    expect(finalBeef?.currentStock).toBe(Math.round((initialBeefStock - expectedBeefDeduction) * 1000) / 1000);
    expect(finalSeaBass?.currentStock).toBe(Math.round((initialSeaBassStock - expectedSeaBassDeduction) * 1000) / 1000);
    expect(finalTruffle?.currentStock).toBe(Math.round((initialTruffleStock - expectedTruffleDeduction) * 1000) / 1000);

    // Verify inventory movements logged for each deduction
    assertInventoryMovementLogged('inv-meat-002', 'deduction_order');
    assertInventoryMovementLogged('inv-dry-002', 'deduction_order');
    assertInventoryMovementLogged('inv-sea-003', 'deduction_order');

    // 6. Strict Idempotency Assertion:
    // Attempting subsequent deductions on all 6 orders must return false and not reduce stock further
    createdOrders.forEach((ord) => {
      const secondDeduction = store.deductInventoryForOrder(ord.id, 'restaurant');
      expect(secondDeduction, `Second deduction for ${ord.orderReference} must be a NO-OP`).toBe(false);
    });

    // Assert stock remains exactly the same after subsequent calls
    const postIdempotencyBeef = findInventoryItem('inv-meat-002');
    const postIdempotencySeaBass = findInventoryItem('inv-sea-003');
    const postIdempotencyTruffle = findInventoryItem('inv-dry-002');

    expect(postIdempotencyBeef?.currentStock).toBe(finalBeef?.currentStock);
    expect(postIdempotencySeaBass?.currentStock).toBe(finalSeaBass?.currentStock);
    expect(postIdempotencyTruffle?.currentStock).toBe(finalTruffle?.currentStock);
  });
});
