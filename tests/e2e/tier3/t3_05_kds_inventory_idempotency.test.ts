/**
 * Tier 3 Cross-Feature Pairwise Combinations Suite
 * Test Suite 05: KDS Kanban & Idempotent Recipe Inventory Deduction
 * Features: F16 (Kitchen Display System) <-> F20/F21 (Inventory & Recipe Deduction Engine)
 * Path: tests/e2e/tier3/t3_05_kds_inventory_idempotency.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { FoodAndBeverageOrder, InventoryItem } from '@/store/types';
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
  assertLowStockAlert,
} from '../helpers/inventoryAsserts';

describe('Tier 3: T3-05 KDS Kanban + Recipe Inventory Idempotency', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('T3-05-1: KDS advances order through 5 Kanban stages and triggers recipe deduction upon completion', () => {
    const store = getStore();

    // Baseline inventory for Prime Beef Tenderloin (inv-meat-002)
    const initialTenderloin = findInventoryItem('inv-meat-002')!;
    expect(initialTenderloin).toBeDefined();
    const stockBefore = initialTenderloin.currentStock;

    // Create KDS restaurant order for 1x Prime Dry-Aged Filet Mignon (rest-005)
    // Recipe requires: 0.25 kg tenderloin (inv-meat-002), 0.2 kg potatoes, 0.05 kg butter, 0.01 L truffle oil
    const order = store.createOrder({
      orderReference: 'ORD-KDS-01',
      department: 'restaurant',
      guestName: 'Chef Table 1',
      orderSource: 'staff_pos',
      destination: 'table',
      tableNumber: 'T-01',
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
      tax: 6.4,
      discount: 0,
      total: 70.4,
      paymentMethod: 'credit_card',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    });

    expect(order.status).toBe('pending');
    expect(order.isInventoryDeducted).toBe(false);

    // KDS Kanban 5-stage progression:
    // 1. Pending -> Accepted
    store.updateOrderStatus(order.id, 'restaurant', 'accepted');
    expect(findOrder(order.id, 'restaurant')?.status).toBe('accepted');

    // 2. Accepted -> Preparing
    store.updateOrderStatus(order.id, 'restaurant', 'preparing');
    expect(findOrder(order.id, 'restaurant')?.status).toBe('preparing');

    // 3. Preparing -> Ready
    store.updateOrderStatus(order.id, 'restaurant', 'ready');
    expect(findOrder(order.id, 'restaurant')?.status).toBe('ready');

    // 4. Ready -> Delivered
    store.updateOrderStatus(order.id, 'restaurant', 'delivered');
    const deliveredOrder = findOrder(order.id, 'restaurant');
    expect(deliveredOrder?.status).toBe('delivered');
    expect(deliveredOrder?.isInventoryDeducted).toBe(true);

    // Invariants:
    // Tenderloin stock decremented by exactly 0.25 kg
    const tenderloinAfter = findInventoryItem('inv-meat-002')!;
    const expectedStock = Math.round((stockBefore - 0.25) * 1000) / 1000;
    expect(tenderloinAfter.currentStock).toBe(expectedStock);

    // Movement logged in inventory movements audit
    assertInventoryMovementLogged('inv-meat-002', 'deduction_order', -0.25);
  });

  it('T3-05-2: Recipe inventory deduction is strictly idempotent when status update or deduction is called repeatedly', () => {
    const store = getStore();

    // Create order for 1x Hokkaido Scallops (rest-001)
    const order = store.createOrder({
      orderReference: 'ORD-IDEM-01',
      department: 'restaurant',
      guestName: 'Idempotency Probe',
      orderSource: 'staff_pos',
      destination: 'table',
      tableNumber: 'T-02',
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
      tax: 2.8,
      discount: 0,
      total: 30.8,
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    });

    // Invariant: assertRecipeDeductionIdempotent exercises:
    // - 1st call decrements stock and sets isInventoryDeducted = true
    // - 2nd call returns false and does NOT alter stock
    assertRecipeDeductionIdempotent(order.id, 'restaurant');

    // Extra safety: 3rd call directly via store action
    const thirdCallResult = store.deductInventoryForOrder(order.id, 'restaurant');
    expect(thirdCallResult, '3rd deduction attempt must return false').toBe(false);

    // Order status updates after delivered do not re-trigger deduction
    const movementsBefore = getStore().inventoryMovements.filter((m) => m.referenceId === order.id);
    store.updateOrderStatus(order.id, 'restaurant', 'delivered');
    const movementsAfter = getStore().inventoryMovements.filter((m) => m.referenceId === order.id);
    expect(movementsAfter.length).toBe(movementsBefore.length);
  });

  it('T3-05-3: Multi-item order correctly deducts multiple recipe ingredients in a single transactional batch', () => {
    const store = getStore();

    const scallopItem = findInventoryItem('inv-sea-001')!;
    const beefItem = findInventoryItem('inv-meat-002')!;
    const butterItem = findInventoryItem('inv-dairy-001')!;

    const scallopBefore = scallopItem.currentStock;
    const beefBefore = beefItem.currentStock;
    const butterBefore = butterItem.currentStock;

    // Order: 2x Scallops (rest-001) + 2x Filet Mignon (rest-005)
    // Scallops recipe per unit: 0.15 kg scallops, 0.03 kg butter
    // Filet Mignon recipe per unit: 0.25 kg beef, 0.05 kg butter
    // Total deductions for 2x each:
    // Scallops: 2 * 0.15 = 0.30 kg
    // Beef: 2 * 0.25 = 0.50 kg
    // Butter: (2 * 0.03) + (2 * 0.05) = 0.06 + 0.10 = 0.16 kg
    const order = store.createOrder({
      orderReference: 'ORD-MULTI-RECIPE',
      department: 'restaurant',
      guestName: 'Banquet Table 4',
      orderSource: 'staff_pos',
      destination: 'table',
      tableNumber: 'T-04',
      items: [
        {
          menuItemId: 'rest-001',
          name: 'Pan-Seared Hokkaido Scallops',
          quantity: 2,
          unitPrice: 28,
          totalPrice: 56,
        },
        {
          menuItemId: 'rest-005',
          name: 'Prime Dry-Aged Filet Mignon (8oz)',
          quantity: 2,
          unitPrice: 64,
          totalPrice: 128,
        },
      ],
      subtotal: 184,
      tax: 18.4,
      discount: 0,
      total: 202.4,
      paymentMethod: 'credit_card',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    });

    // Execute deduction
    const success = store.deductInventoryForOrder(order.id, 'restaurant');
    expect(success).toBe(true);

    // Invariants:
    const scallopAfter = findInventoryItem('inv-sea-001')!;
    const beefAfter = findInventoryItem('inv-meat-002')!;
    const butterAfter = findInventoryItem('inv-dairy-001')!;

    expect(scallopAfter.currentStock).toBe(Math.round((scallopBefore - 0.3) * 1000) / 1000);
    expect(beefAfter.currentStock).toBe(Math.round((beefBefore - 0.5) * 1000) / 1000);
    expect(butterAfter.currentStock).toBe(Math.round((butterBefore - 0.16) * 1000) / 1000);
  });

  it('T3-05-4: Inventory deduction triggering stock <= reorderPoint generates real-time low-stock alert notification', () => {
    const store = getStore();
    const tenderloin = findInventoryItem('inv-meat-002')!;

    // Set stock to 8.2 kg (reorderPoint is 8.0 kg)
    store.adjustStock(tenderloin.id, 8.2, 'Testing low-stock threshold trigger');
    expect(findInventoryItem(tenderloin.id)?.currentStock).toBe(8.2);

    // Place order for 1x Filet Mignon (requires 0.25 kg)
    // New stock after deduction: 8.2 - 0.25 = 7.95 kg (<= reorderPoint 8.0)
    const order = store.createOrder({
      orderReference: 'ORD-LOW-STOCK-01',
      department: 'restaurant',
      guestName: 'Stock Trigger Guest',
      orderSource: 'staff_pos',
      destination: 'table',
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
      tax: 6.4,
      discount: 0,
      total: 70.4,
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    });

    // Advance to delivered to trigger deduction and alert
    store.updateOrderStatus(order.id, 'restaurant', 'delivered');

    // Invariants:
    // 1. Stock is 7.95 kg
    expect(findInventoryItem(tenderloin.id)?.currentStock).toBe(7.95);

    // 2. Low stock alert notification is generated in store
    assertLowStockAlert('inv-meat-002');
  });
});
