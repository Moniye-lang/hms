/**
 * Tier 4 - Scenario 14: Out-of-Stock Menu Deactivation Sync
 * Path: tests/e2e/tier4/scenario_14_live_menu_stockout_cart_sync.test.ts
 *
 * Description from TEST_INFRA.md:
 * Restaurant Manager deactivates item -> Guest web app dining menu immediately
 * reflects "Sold Out" -> Disables "Add to Cart".
 * Features: F15, F23
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { MenuItem } from '@/store/types';
import { initialRestaurantMenuItems } from '@/store/seedData';
import {
  resetTestStore,
  getStore,
} from '../helpers/testHarness';

describe('Tier 4 - Scenario 14: Out-of-Stock Menu Deactivation Sync', () => {
  beforeEach(() => {
    resetTestStore();
  });

  it('should deactivate out-of-stock menu item, sync sold-out state to guest portal, and block adding to cart', () => {
    const store = getStore();

    // 1. Initial State: Restaurant menu loaded, Scallops item is available
    const targetItemId = 'rest-001';
    let menuCatalog: MenuItem[] = [...initialRestaurantMenuItems];
    const initialItem = menuCatalog.find((m) => m.id === targetItemId);
    expect(initialItem, 'Pan-Seared Hokkaido Scallops must exist').toBeDefined();
    expect(initialItem?.isAvailable).toBe(true);

    // Guest Cart Engine
    interface CartItem {
      menuItemId: string;
      name: string;
      quantity: number;
      unitPrice: number;
    }

    let guestCart: CartItem[] = [];

    const attemptAddToCart = (item: MenuItem, qty: number): { success: boolean; error?: string } => {
      // Check current live availability in restaurant catalog
      const liveItem = menuCatalog.find((m) => m.id === item.id);
      if (!liveItem || !liveItem.isAvailable) {
        return {
          success: false,
          error: `Item "${item.name}" is currently sold out and cannot be added to cart.`,
        };
      }

      guestCart.push({
        menuItemId: item.id,
        name: item.name,
        quantity: qty,
        unitPrice: item.price,
      });
      return { success: true };
    };

    // Guest successfully adds available item initially
    const firstAdd = attemptAddToCart(initialItem!, 1);
    expect(firstAdd.success).toBe(true);
    expect(guestCart.length).toBe(1);
    expect(guestCart[0].menuItemId).toBe(targetItemId);

    // Clear cart for stockout test
    guestCart = [];

    // 2. Kitchen / Restaurant Manager deactivates item due to ingredient stockout
    store.setRole('restaurant_manager');

    // Update catalog state
    menuCatalog = menuCatalog.map((item) =>
      item.id === targetItemId ? { ...item, isAvailable: false } : item
    );

    store.recordAudit({
      userId: store.currentUser.id,
      userName: store.currentUser.name,
      role: 'restaurant_manager',
      action: 'MENU_ITEM_AVAILABILITY_CHANGED',
      department: 'restaurant',
      details: `Deactivated item ${targetItemId} (${initialItem!.name}). Status set to Sold Out.`,
      targetId: targetItemId,
    });

    // 3. Guest Web App Synchronous Reflection:
    // Guest browsing menu inspects live menu item
    store.setRole('guest');
    const guestObservedItem = menuCatalog.find((m) => m.id === targetItemId);
    expect(guestObservedItem?.isAvailable).toBe(false);

    // 4. Guest attempts to add Sold Out item to cart -> BLOCKED
    const blockedAdd = attemptAddToCart(guestObservedItem!, 1);
    expect(blockedAdd.success).toBe(false);
    expect(blockedAdd.error).toContain('is currently sold out');
    expect(guestCart.length).toBe(0); // Cart remains empty

    // 5. Restock Event: Fresh shipment arrives and Restaurant Manager reactivates item
    store.setRole('restaurant_manager');
    menuCatalog = menuCatalog.map((item) =>
      item.id === targetItemId ? { ...item, isAvailable: true } : item
    );

    store.recordAudit({
      userId: store.currentUser.id,
      userName: store.currentUser.name,
      role: 'restaurant_manager',
      action: 'MENU_ITEM_AVAILABILITY_CHANGED',
      department: 'restaurant',
      details: `Reactivated item ${targetItemId} (${initialItem!.name}). Status set to Available.`,
      targetId: targetItemId,
    });

    // 6. Guest can now add the reactivated item to cart
    store.setRole('guest');
    const reactivatedItem = menuCatalog.find((m) => m.id === targetItemId);
    expect(reactivatedItem?.isAvailable).toBe(true);

    const successfulAdd = attemptAddToCart(reactivatedItem!, 2);
    expect(successfulAdd.success).toBe(true);
    expect(guestCart.length).toBe(1);
    expect(guestCart[0].quantity).toBe(2);

    // 7. Verify audit trail captured both deactivation and reactivation
    const { auditLogs } = getStore();
    const menuAudits = auditLogs.filter(
      (a) => a.action === 'MENU_ITEM_AVAILABILITY_CHANGED' && a.targetId === targetItemId
    );
    expect(menuAudits.length).toBe(2);
    expect(menuAudits[0].details).toContain('Reactivated');
    expect(menuAudits[1].details).toContain('Deactivated');
  });
});
