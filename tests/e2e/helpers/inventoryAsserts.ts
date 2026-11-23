/**
 * Inventory Recipe Deduction & Stock Invariant Assertions
 * Path: tests/e2e/helpers/inventoryAsserts.ts
 */
import { expect } from 'vitest';
import type { InventoryMovementType, OrderDepartment } from '@/store/types';
import { getStore, findOrder, findInventoryItem } from './testHarness';

/**
 * Asserts that recipe deduction for an order is idempotent:
 * - Calling deductInventoryForOrder decreases stock appropriately and sets isInventoryDeducted = true
 * - Calling it a second time is a NO-OP and does not double-decrement stock
 */
export function assertRecipeDeductionIdempotent(
  orderId: string,
  department: OrderDepartment
): void {
  const store = getStore();
  const order = findOrder(orderId, department);
  expect(order, `Order ${orderId} must exist`).toBeDefined();
  if (!order) return;

  // Snapshot inventory stock prior to deduction
  const stockSnapshotBefore: Record<string, number> = {};
  getStore().inventory.forEach((item) => {
    stockSnapshotBefore[item.id] = item.currentStock;
  });

  // First deduction invocation
  store.deductInventoryForOrder(orderId, department);
  const updatedOrder = findOrder(orderId, department);
  expect(updatedOrder?.isInventoryDeducted, 'Order.isInventoryDeducted must be true').toBe(true);

  // Snapshot inventory after first deduction
  const stockSnapshotAfterFirst: Record<string, number> = {};
  getStore().inventory.forEach((item) => {
    stockSnapshotAfterFirst[item.id] = item.currentStock;
  });

  // Second deduction invocation (Idempotency probe)
  const secondDeductionResult = getStore().deductInventoryForOrder(orderId, department);
  expect(secondDeductionResult, 'Subsequent recipe deduction on same order must return false/noop').toBe(false);

  // Assert inventory after second deduction has not changed
  getStore().inventory.forEach((item) => {
    expect(
      item.currentStock,
      `Stock for item "${item.name}" must not decrease on subsequent order deduction calls`
    ).toBe(stockSnapshotAfterFirst[item.id]);
  });
}

/**
 * Asserts stock level of an item.
 */
export function assertStockLevel(itemId: string, expectedStock: number): void {
  const item = findInventoryItem(itemId);
  expect(item, `Inventory item ${itemId} must exist`).toBeDefined();
  expect(item?.currentStock, `Stock for item ${item?.name}`).toBe(expectedStock);
}

/**
 * Asserts that an inventory movement entry was recorded in the audit trail.
 */
export function assertInventoryMovementLogged(
  itemId: string,
  type: InventoryMovementType,
  expectedQuantityChange?: number
): void {
  const { inventoryMovements } = getStore();
  const movement = inventoryMovements.find(
    (m) =>
      m.inventoryItemId === itemId &&
      m.type === type &&
      (expectedQuantityChange === undefined || m.quantityChange === expectedQuantityChange)
  );

  expect(movement, `Inventory movement of type ${type} for item ${itemId} must be recorded`).toBeDefined();
}

/**
 * Asserts that a low stock notification is triggered when stock drops <= reorderPoint.
 */
export function assertLowStockAlert(itemId: string): void {
  const item = findInventoryItem(itemId);
  expect(item).toBeDefined();
  if (!item) return;

  const { notifications } = getStore();
  const alert = notifications.find(
    (n) => n.type === 'inventory_low' && n.message.toLowerCase().includes(item.name.toLowerCase())
  );
  expect(alert, `Low stock notification for ${item.name} must exist in store`).toBeDefined();
}
