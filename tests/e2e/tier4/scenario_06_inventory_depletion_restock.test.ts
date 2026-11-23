/**
 * Tier 4 - Scenario 06: Critical Inventory Depletion & Restock
 * Path: tests/e2e/tier4/scenario_06_inventory_depletion_restock.test.ts
 *
 * Description from TEST_INFRA.md:
 * High cocktail demand reduces whiskey stock to 0 -> Automated low-stock alert triggered ->
 * Notification sent to Lounge Manager -> Restock PO logged with supplier and cost ->
 * Audit trail verified.
 * Features: F18, F20, F28, F30
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { FoodAndBeverageOrder } from '@/store/types';
import {
  resetTestStore,
  getStore,
  findInventoryItem,
  findOrder,
} from '../helpers/testHarness';
import {
  assertStockLevel,
  assertInventoryMovementLogged,
  assertLowStockAlert,
} from '../helpers/inventoryAsserts';

describe('Tier 4 - Scenario 06: Critical Inventory Depletion & Restock', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should detect critical whiskey depletion, trigger low-stock notification, execute restock PO, and log full audit trail', () => {
    const store = getStore();

    // 1. Initial State: Locate Bourbon Whiskey Reserve (inv-spi-001)
    const whiskey = findInventoryItem('inv-spi-001');
    expect(whiskey, 'Bourbon Whiskey Reserve must exist in inventory').toBeDefined();
    expect(whiskey!.currentStock).toBe(18.0);
    expect(whiskey!.reorderPoint).toBe(5.0);

    // 2. High Cocktail Demand Surge:
    // Create high-volume lounge cocktail orders for Smoked Cherry Wood Old Fashioned (uses 0.06L whiskey per cocktail)
    // 300 cocktails require 300 * 0.06L = 18.0L, depleting stock to exactly 0.
    const surgeOrder: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'> = {
      orderReference: 'ORD-SURGE-WHISKEY',
      department: 'lounge',
      guestName: 'Lounge Private Gala',
      tableNumber: 'Main Lounge Bar',
      orderSource: 'staff_pos',
      destination: 'bar',
      items: [
        {
          menuItemId: 'lng-001',
          name: 'Smoked Cherry Wood Old Fashioned',
          quantity: 300,
          unitPrice: 28,
          totalPrice: 8400,
        },
      ],
      subtotal: 8400,
      tax: 0,
      discount: 0,
      total: 8400,
      paymentMethod: 'credit_card',
      paymentStatus: 'paid',
      status: 'pending',
      isInventoryDeducted: false,
    };

    const order = store.createOrder(surgeOrder);
    expect(order.id).toBeDefined();

    // 3. Process order in KDS to delivered, triggering recipe deduction
    store.updateOrderStatus(order.id, 'lounge', 'delivered');

    // 4. Assert stock drops to 0 (critical depletion)
    const depletedWhiskey = findInventoryItem('inv-spi-001');
    expect(depletedWhiskey?.currentStock).toBe(0);

    // 5. Automated Low-Stock Alert Invariant:
    // When stock dropped below reorderPoint (5.0L), an automated notification of type 'inventory_low' was triggered
    const { notifications } = getStore();
    const whiskeyAlert = notifications.find(
      (n) => n.type === 'inventory_low' && n.message.toLowerCase().includes('bourbon whiskey')
    );
    expect(whiskeyAlert, 'Automated low stock notification must exist in store').toBeDefined();
    expect(whiskeyAlert?.priority).toBe('high');
    expect(whiskeyAlert?.isRead).toBe(false);

    // 6. Lounge Manager inspects and acknowledges the notification
    store.setRole('lounge_manager');
    store.markNotificationAsRead(whiskeyAlert!.id);

    const updatedAlert = getStore().notifications.find((n) => n.id === whiskeyAlert!.id);
    expect(updatedAlert?.isRead).toBe(true);

    // 7. Restock PO logged with supplier and cost:
    // Restock 24.0 Liters at $48.00/L from 'Brown-Forman Select'
    const restockQty = 24.0;
    const unitCost = 48.0;
    const supplier = 'Brown-Forman Select';

    store.restockItem('inv-spi-001', restockQty, unitCost, supplier);

    // Verify stock is restored
    const restockedWhiskey = findInventoryItem('inv-spi-001');
    expect(restockedWhiskey?.currentStock).toBe(24.0);
    expect(restockedWhiskey?.unitCost).toBe(unitCost);
    expect(restockedWhiskey?.supplier).toBe(supplier);

    // 8. Verify Inventory Movement Audit Trail
    assertInventoryMovementLogged('inv-spi-001', 'deduction_order');
    assertInventoryMovementLogged('inv-spi-001', 'restock', restockQty);

    // 9. Verify General Audit Logs
    const { auditLogs } = getStore();
    const restockAudit = auditLogs.find(
      (a) => a.action === 'INVENTORY_RESTOCKED' && a.targetId === 'inv-spi-001'
    );
    expect(restockAudit, 'Audit trail must record INVENTORY_RESTOCKED action').toBeDefined();
    expect(restockAudit?.details).toContain('24');
    expect(restockAudit?.details).toContain('Bourbon Whiskey');
  });
});
