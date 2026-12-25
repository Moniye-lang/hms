/**
 * Inventory Management & Idempotent Recipe Deduction Slice
 */

import type { StateCreator } from 'zustand';
import type {
  HotelState,
  InventoryItem,
  InventoryMovement,
  FoodAndBeverageOrder,
  MenuItem,
} from '../types';
import {
  initialInventoryItems,
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
} from '../seedData';
import { logStaffActivity } from '@/lib/logStaffActivity';

export interface InventorySlice {
  inventory: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'lastRestocked'>) => InventoryItem;
  removeInventoryItem: (itemId: string) => void;
  deductInventoryForOrder: (orderId: string, department: 'restaurant' | 'lounge') => boolean;
  restockItem: (itemId: string, quantity: number, cost: number, supplier: string) => void;
  logWastage: (itemId: string, quantity: number, reason: string) => void;
  adjustStock: (itemId: string, newQuantity: number, reason: string) => void;
}

const allMenuItems: MenuItem[] = [...initialRestaurantMenuItems, ...initialLoungeMenuItems];

export const createInventorySlice: StateCreator<HotelState, [], [], InventorySlice> = (set, get) => ({
  inventory: initialInventoryItems,
  inventoryMovements: [],

  addInventoryItem: (itemData: Omit<InventoryItem, 'id' | 'lastRestocked'>) => {
    const nowIso = new Date().toISOString();
    const user = get().currentUser;
    const id = `stk-${Date.now().toString().slice(-6)}`;
    const newItem: InventoryItem = {
      ...itemData,
      id,
      lastRestocked: nowIso,
    };

    const openingMovement: InventoryMovement = {
      id: `mov-${Date.now()}`,
      inventoryItemId: id,
      itemName: newItem.name,
      type: 'restock',
      quantityChange: newItem.currentStock,
      balanceAfter: newItem.currentStock,
      reason: `Initial stock added (${newItem.supplier || 'Direct Purchase'})`,
      timestamp: nowIso,
      performedBy: user.name,
    };

    set((state) => ({
      inventory: [newItem, ...state.inventory],
      inventoryMovements: [openingMovement, ...state.inventoryMovements],
    }));

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'INVENTORY_ITEM_CREATED',
      department: 'management',
      details: `Added stock item ${newItem.name} (${newItem.currentStock} ${newItem.unit})`,
      targetId: id,
    });

    logStaffActivity({
      portal: 'stock_staff',
      category: 'stock',
      action: 'Added Stock Item',
      details: `Added ${newItem.name} (${newItem.currentStock} ${newItem.unit}, unit cost ₦${newItem.unitCost.toLocaleString()}, supplier: ${newItem.supplier || 'Local Supplier'}).`,
      targetRef: newItem.name,
    });

    return newItem;
  },

  removeInventoryItem: (itemId: string) => {
    const target = get().inventory.find((i) => i.id === itemId);
    set((state) => ({
      inventory: state.inventory.filter((i) => i.id !== itemId),
    }));
    if (target) {
      const user = get().currentUser;
      get().recordAudit({
        userId: user.id,
        userName: user.name,
        role: user.role,
        action: 'INVENTORY_ITEM_REMOVED',
        department: 'management',
        details: `Removed stock item ${target.name}`,
        targetId: itemId,
      });

      logStaffActivity({
        portal: 'stock_staff',
        category: 'stock',
        action: 'Removed Stock Item',
        details: `Removed stock item ${target.name} (was ${target.currentStock} ${target.unit}).`,
        targetRef: target.name,
      });
    }
  },

  deductInventoryForOrder: (orderId: string, department: 'restaurant' | 'lounge') => {
    const state = get();
    const ordersPool: FoodAndBeverageOrder[] =
      department === 'restaurant'
        ? state.restaurantOrders
        : state.loungeOrders;

    const order = ordersPool.find((o) => o.id === orderId || o.orderReference === orderId);
    if (!order) {
      return false;
    }

    // IDEMPOTENCY GUARD: If inventory was already deducted for this order, do nothing!
    if (order.isInventoryDeducted) {
      return false;
    }

    const nowIso = new Date().toISOString();
    const user = state.currentUser;
    const movementsToAdd: InventoryMovement[] = [];
    const updatedInventory = [...state.inventory];

    const allMenuItemsPool = [
      ...(state.restaurantMenuItems || initialRestaurantMenuItems),
      ...(state.loungeMenuItems || initialLoungeMenuItems),
    ];

    for (const orderItem of order.items) {
      const menuItem = allMenuItemsPool.find(
        (m) => m.id === orderItem.menuItemId || m.name.toLowerCase() === orderItem.name.toLowerCase()
      );
      if (!menuItem || !menuItem.recipeIngredients || menuItem.recipeIngredients.length === 0) {
        continue;
      }

      for (const ingredient of menuItem.recipeIngredients) {
        const totalQtyNeeded = ingredient.quantityRequired * orderItem.quantity;
        const invIndex = updatedInventory.findIndex(
          (inv) => inv.id === ingredient.inventoryItemId || inv.name.toLowerCase() === ingredient.inventoryItemName.toLowerCase()
        );

        if (invIndex >= 0) {
          const invItem = updatedInventory[invIndex];
          const newStock = Math.max(0, Math.round((invItem.currentStock - totalQtyNeeded) * 1000) / 1000);

          updatedInventory[invIndex] = {
            ...invItem,
            currentStock: newStock,
          };

          movementsToAdd.push({
            id: `mov-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            inventoryItemId: invItem.id,
            itemName: invItem.name,
            type: 'deduction_order',
            quantityChange: -totalQtyNeeded,
            balanceAfter: newStock,
            reason: `Recipe deduction for Order ${order.orderReference} (${orderItem.name} x${orderItem.quantity})`,
            referenceId: order.id,
            timestamp: nowIso,
            performedBy: user.name,
          });

          // Low-stock alert trigger
          if (newStock <= invItem.reorderPoint) {
            get().addNotification({
              type: 'inventory_low',
              title: 'Low Stock Alert',
              message: `${invItem.name} is at ${newStock} ${invItem.unit} (Reorder point: ${invItem.reorderPoint} ${invItem.unit}).`,
              priority: 'high',
            });
          }
        }
      }
    }

    // Mark order as deducted in its respective array
    if (department === 'restaurant') {
      set((s) => ({
        inventory: updatedInventory,
        inventoryMovements: [...movementsToAdd, ...s.inventoryMovements],
        restaurantOrders: s.restaurantOrders.map((o) =>
          o.id === order.id ? { ...o, isInventoryDeducted: true } : o
        ),
      }));
    } else {
      set((s) => ({
        inventory: updatedInventory,
        inventoryMovements: [...movementsToAdd, ...s.inventoryMovements],
        loungeOrders: s.loungeOrders.map((o) =>
          o.id === order.id ? { ...o, isInventoryDeducted: true } : o
        ),
      }));
    }

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'INVENTORY_RECIPE_DEDUCTED',
      department: department === 'restaurant' ? 'restaurant' : 'lounge',
      details: `Idempotent recipe deduction executed for Order ${order.orderReference} (${movementsToAdd.length} ingredients reduced).`,
      targetId: order.id,
    });

    return true;
  },

  restockItem: (itemId: string, quantity: number, cost: number, supplier: string) => {
    const nowIso = new Date().toISOString();
    const user = get().currentUser;
    let balanceAfter = 0;
    let itemName = '';

    set((state) => {
      const updatedInventory = state.inventory.map((inv) => {
        if (inv.id !== itemId) return inv;
        itemName = inv.name;
        balanceAfter = Math.max(0, inv.currentStock + quantity);
        return {
          ...inv,
          currentStock: balanceAfter,
          unitCost: cost > 0 ? cost : inv.unitCost,
          supplier: supplier || inv.supplier,
          lastRestocked: nowIso,
        };
      });

      const movement: InventoryMovement = {
        id: `mov-${Date.now()}`,
        inventoryItemId: itemId,
        itemName,
        type: 'restock',
        quantityChange: quantity,
        balanceAfter,
        reason: `Purchase Restock from ${supplier || 'primary supplier'}`,
        timestamp: nowIso,
        performedBy: user.name,
      };

      return {
        inventory: updatedInventory,
        inventoryMovements: [movement, ...state.inventoryMovements],
      };
    });

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'INVENTORY_RESTOCKED',
      department: 'management',
      details: `Restocked ${quantity} units of ${itemName} (Supplier: ${supplier})`,
      targetId: itemId,
    });

    logStaffActivity({
      portal: 'stock_staff',
      category: 'stock',
      action: 'Restocked Inventory',
      details: `Added +${quantity} to ${itemName} (new balance: ${balanceAfter}, supplier: ${supplier || 'Primary supplier'}).`,
      targetRef: itemName || itemId,
    });
  },

  logWastage: (itemId: string, quantity: number, reason: string) => {
    const nowIso = new Date().toISOString();
    const user = get().currentUser;
    let balanceAfter = 0;
    let itemName = '';

    set((state) => {
      const updatedInventory = state.inventory.map((inv) => {
        if (inv.id !== itemId) return inv;
        itemName = inv.name;
        balanceAfter = Math.max(0, inv.currentStock - quantity);
        return {
          ...inv,
          currentStock: balanceAfter,
        };
      });

      const movement: InventoryMovement = {
        id: `mov-${Date.now()}`,
        inventoryItemId: itemId,
        itemName,
        type: 'wastage',
        quantityChange: -quantity,
        balanceAfter,
        reason: `Wastage logged: ${reason}`,
        timestamp: nowIso,
        performedBy: user.name,
      };

      return {
        inventory: updatedInventory,
        inventoryMovements: [movement, ...state.inventoryMovements],
      };
    });

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'INVENTORY_WASTAGE_LOGGED',
      department: 'management',
      details: `Logged wastage of ${quantity} for ${itemName}. Reason: ${reason}`,
      targetId: itemId,
    });

    logStaffActivity({
      portal: 'stock_staff',
      category: 'stock',
      action: 'Logged Stock Wastage',
      details: `Wrote off -${quantity} of ${itemName} (remaining: ${balanceAfter}). Reason: ${reason}`,
      targetRef: itemName || itemId,
    });
  },

  adjustStock: (itemId: string, newQuantity: number, reason: string) => {
    const nowIso = new Date().toISOString();
    const user = get().currentUser;
    let diff = 0;
    let itemName = '';

    set((state) => {
      const updatedInventory = state.inventory.map((inv) => {
        if (inv.id !== itemId) return inv;
        itemName = inv.name;
        diff = newQuantity - inv.currentStock;
        return {
          ...inv,
          currentStock: newQuantity,
        };
      });

      const movement: InventoryMovement = {
        id: `mov-${Date.now()}`,
        inventoryItemId: itemId,
        itemName,
        type: 'adjustment',
        quantityChange: diff,
        balanceAfter: newQuantity,
        reason: `Manual Count Adjustment: ${reason}`,
        timestamp: nowIso,
        performedBy: user.name,
      };

      return {
        inventory: updatedInventory,
        inventoryMovements: [movement, ...state.inventoryMovements],
      };
    });

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'INVENTORY_STOCK_ADJUSTED',
      department: 'management',
      details: `Adjusted stock for ${itemName} to ${newQuantity}. Reason: ${reason}`,
      targetId: itemId,
    });

    logStaffActivity({
      portal: 'stock_staff',
      category: 'stock',
      action: 'Adjusted Stock Count',
      details: `Adjusted ${itemName} to ${newQuantity} (${diff >= 0 ? `+${diff}` : diff}). Reason: ${reason}`,
      targetRef: itemName || itemId,
    });
  },
});
