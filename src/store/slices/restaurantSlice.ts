/**
 * Restaurant Operations Slice
 */

import type { StateCreator } from 'zustand';
import type {
  HotelState,
  FoodAndBeverageOrder,
  OrderPreparationStatus,
  MenuItem,
} from '../types';
import {
  initialOrders,
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
} from '../seedData';

export interface RestaurantSlice {
  restaurantOrders: FoodAndBeverageOrder[];
  restaurantMenuItems: MenuItem[];
  loungeMenuItems: MenuItem[];
  createOrder: (order: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'>) => FoodAndBeverageOrder;
  updateOrderStatus: (orderId: string, department: 'restaurant' | 'lounge', status: string) => void;
  addMenuItem: (item: MenuItem) => void;
  updateMenuItem: (item: MenuItem) => void;
  deleteMenuItem: (itemId: string, department: 'restaurant' | 'lounge') => void;
  toggleMenuItemAvailability: (itemId: string, department: 'restaurant' | 'lounge') => void;
}

export const createRestaurantSlice: StateCreator<HotelState, [], [], RestaurantSlice> = (set, get) => ({
  restaurantOrders: initialOrders.filter((o) => o.department === 'restaurant'),
  restaurantMenuItems: initialRestaurantMenuItems,
  loungeMenuItems: initialLoungeMenuItems,

  createOrder: (orderData: Omit<FoodAndBeverageOrder, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = `ord-${orderData.department === 'lounge' ? 'lng' : 'rest'}-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const newOrder: FoodAndBeverageOrder = {
      ...orderData,
      id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (newOrder.department === 'restaurant') {
      set((state) => ({
        restaurantOrders: [newOrder, ...state.restaurantOrders],
      }));
    } else {
      set((state) => ({
        loungeOrders: [newOrder, ...state.loungeOrders],
      }));
    }

    // If order is charged to room, post debit transaction to stay folio
    if (newOrder.paymentMethod === 'charged_to_room' || newOrder.paymentStatus === 'charged_to_room') {
      const activeStays = get().activeStays;
      const stay = activeStays.find(
        (s) =>
          (newOrder.guestId && s.guestId === newOrder.guestId) ||
          (newOrder.roomNumber && s.roomNumber === newOrder.roomNumber)
      );

      if (stay) {
        get().postLedgerTransaction(stay.id, {
          stayId: stay.id,
          folioId: stay.folioId,
          department: newOrder.department === 'restaurant' ? 'restaurant' : 'lounge',
          description: `${newOrder.department === 'restaurant' ? 'Restaurant Dining' : 'Lounge Order'}: ${newOrder.items.map((i) => i.name).join(', ')} (Ref: ${newOrder.orderReference})`,
          amount: newOrder.total,
          transactionType: 'charge',
          paymentMethod: 'charged_to_room',
          paymentStatus: 'charged_to_room',
          referenceId: newOrder.id,
        });
      }
    }

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'ORDER_CREATED',
      department: newOrder.department === 'restaurant' ? 'restaurant' : 'lounge',
      details: `Created order ${newOrder.orderReference} for ${newOrder.guestName} ($${newOrder.total.toFixed(2)})`,
      targetId: id,
    });

    get().addNotification({
      type: 'order_placed',
      title: `New ${newOrder.department === 'restaurant' ? 'Restaurant' : 'Lounge'} Order`,
      message: `${newOrder.guestName} placed order ${newOrder.orderReference} (${newOrder.destination}).`,
      priority: 'medium',
    });

    return newOrder;
  },

  updateOrderStatus: (orderId: string, department: 'restaurant' | 'lounge', status: string) => {
    const nowIso = new Date().toISOString();
    const typedStatus = status.toLowerCase() as OrderPreparationStatus;

    if (department === 'restaurant') {
      set((state) => ({
        restaurantOrders: state.restaurantOrders.map((ord) =>
          ord.id === orderId || ord.orderReference === orderId
            ? { ...ord, status: typedStatus, updatedAt: nowIso }
            : ord
        ),
      }));
    } else {
      set((state) => ({
        loungeOrders: state.loungeOrders.map((ord) =>
          ord.id === orderId || ord.orderReference === orderId
            ? { ...ord, status: typedStatus, updatedAt: nowIso }
            : ord
        ),
      }));
    }

    // When status reaches delivered, served, or ready, execute idempotent inventory deduction
    if (typedStatus === 'delivered' || typedStatus === 'ready' || (status.toLowerCase() === 'served')) {
      get().deductInventoryForOrder(orderId, department);
    }

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'ORDER_STATUS_CHANGED',
      department: department === 'restaurant' ? 'restaurant' : 'lounge',
      details: `Order ${orderId} moved to status: ${status}`,
      targetId: orderId,
    });

    if (typedStatus === 'ready') {
      get().addNotification({
        type: 'order_ready',
        title: 'Order Ready for Delivery / Service',
        message: `Order ${orderId} is prepared and ready.`,
        priority: 'high',
      });
    }
  },

  addMenuItem: (item: MenuItem) => {
    const user = get().currentUser;
    if (item.department === 'restaurant') {
      set((state) => ({
        restaurantMenuItems: [item, ...state.restaurantMenuItems],
      }));
    } else {
      set((state) => ({
        loungeMenuItems: [item, ...state.loungeMenuItems],
      }));
    }

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'MENU_ITEM_CREATED',
      department: item.department,
      details: `Added new menu item ${item.name} ($${item.price.toFixed(2)}) with ${item.recipeIngredients.length} recipe ingredients`,
      targetId: item.id,
    });
  },

  updateMenuItem: (item: MenuItem) => {
    const user = get().currentUser;
    if (item.department === 'restaurant') {
      set((state) => ({
        restaurantMenuItems: state.restaurantMenuItems.map((m) => (m.id === item.id ? item : m)),
      }));
    } else {
      set((state) => ({
        loungeMenuItems: state.loungeMenuItems.map((m) => (m.id === item.id ? item : m)),
      }));
    }

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'MENU_ITEM_UPDATED',
      department: item.department,
      details: `Updated menu item ${item.name} ($${item.price.toFixed(2)})`,
      targetId: item.id,
    });
  },

  deleteMenuItem: (itemId: string, department: 'restaurant' | 'lounge') => {
    const user = get().currentUser;
    if (department === 'restaurant') {
      set((state) => ({
        restaurantMenuItems: state.restaurantMenuItems.filter((m) => m.id !== itemId),
      }));
    } else {
      set((state) => ({
        loungeMenuItems: state.loungeMenuItems.filter((m) => m.id !== itemId),
      }));
    }

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'MENU_ITEM_DELETED',
      department,
      details: `Deleted menu item ${itemId} from ${department}`,
      targetId: itemId,
    });
  },

  toggleMenuItemAvailability: (itemId: string, department: 'restaurant' | 'lounge') => {
    const user = get().currentUser;
    let updatedName = '';
    let newStatus = false;

    if (department === 'restaurant') {
      set((state) => ({
        restaurantMenuItems: state.restaurantMenuItems.map((m) => {
          if (m.id === itemId) {
            updatedName = m.name;
            newStatus = !m.isAvailable;
            return { ...m, isAvailable: newStatus };
          }
          return m;
        }),
      }));
    } else {
      set((state) => ({
        loungeMenuItems: state.loungeMenuItems.map((m) => {
          if (m.id === itemId) {
            updatedName = m.name;
            newStatus = !m.isAvailable;
            return { ...m, isAvailable: newStatus };
          }
          return m;
        }),
      }));
    }

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'MENU_AVAILABILITY_TOGGLED',
      department,
      details: `Toggled availability for ${updatedName} to ${newStatus ? 'AVAILABLE' : 'UNAVAILABLE'}`,
      targetId: itemId,
    });
  },
});
