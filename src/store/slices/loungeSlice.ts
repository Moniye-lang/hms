/**
 * Lounge Operations & Tabs Slice
 */

import type { StateCreator } from 'zustand';
import type {
  HotelState,
  FoodAndBeverageOrder,
  LoungeTab,
  PaymentMethod,
} from '../types';
import { initialOrders, initialLoungeTabs } from '../seedData';

export interface LoungeSlice {
  loungeOrders: FoodAndBeverageOrder[];
  loungeTabs: LoungeTab[];
  openLoungeTab: (seatingLocation: string, guestId?: string, roomNumber?: string) => LoungeTab;
  addOrderToTab: (tabId: string, order: FoodAndBeverageOrder) => void;
  settleLoungeTab: (tabId: string, method: PaymentMethod) => void;
}

export const createLoungeSlice: StateCreator<HotelState, [], [], LoungeSlice> = (set, get) => ({
  loungeOrders: initialOrders.filter((o) => o.department === 'lounge'),
  loungeTabs: initialLoungeTabs,

  openLoungeTab: (seatingLocation: string, guestId?: string, roomNumber?: string) => {
    const id = `tab-${Date.now()}`;
    const newTab: LoungeTab = {
      id,
      tabName: `${seatingLocation}${roomNumber ? ` (Room ${roomNumber})` : ''}`,
      seatingLocation,
      guestId,
      roomNumber,
      openedAt: new Date().toISOString(),
      status: 'open',
      orders: [],
      totalAmount: 0,
    };

    set((state) => ({
      loungeTabs: [newTab, ...state.loungeTabs],
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'LOUNGE_TAB_OPENED',
      department: 'lounge',
      details: `Opened lounge tab for ${seatingLocation}${roomNumber ? ` (Room ${roomNumber})` : ''}`,
      targetId: id,
    });

    return newTab;
  },

  addOrderToTab: (tabId: string, order: FoodAndBeverageOrder) => {
    set((state) => ({
      loungeTabs: state.loungeTabs.map((tab) => {
        if (tab.id !== tabId) return tab;
        const updatedOrders = [...tab.orders, order];
        const updatedTotal = updatedOrders.reduce((sum, ord) => sum + ord.total, 0);
        return {
          ...tab,
          orders: updatedOrders,
          totalAmount: Math.round(updatedTotal * 100) / 100,
        };
      }),
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'ORDER_ADDED_TO_TAB',
      department: 'lounge',
      details: `Added order ${order.orderReference} ($${order.total.toFixed(2)}) to tab ${tabId}`,
      targetId: tabId,
    });
  },

  settleLoungeTab: (tabId: string, method: PaymentMethod) => {
    const state = get();
    const tab = state.loungeTabs.find((t) => t.id === tabId);
    if (!tab) {
      throw new Error(`Lounge tab not found: ${tabId}`);
    }

    const nowIso = new Date().toISOString();

    // If charged to room, post debit transaction to guest stay folio
    if (method === 'charged_to_room' && tab.totalAmount > 0) {
      const stay = state.activeStays.find(
        (s) =>
          (tab.guestId && s.guestId === tab.guestId) ||
          (tab.roomNumber && s.roomNumber === tab.roomNumber)
      );

      if (stay) {
        get().postLedgerTransaction(stay.id, {
          stayId: stay.id,
          folioId: stay.folioId,
          department: 'lounge',
          description: `Lounge Tab Settle: ${tab.seatingLocation} (${tab.orders.length} orders)`,
          amount: tab.totalAmount,
          transactionType: 'charge',
          paymentMethod: 'charged_to_room',
          paymentStatus: 'charged_to_room',
          referenceId: tab.id,
        });
      }
    }

    set((s) => ({
      loungeTabs: s.loungeTabs.map((t) =>
        t.id === tabId
          ? {
              ...t,
              status: 'settled',
              closedAt: nowIso,
              paymentMethod: method,
            }
          : t
      ),
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'LOUNGE_TAB_SETTLED',
      department: 'lounge',
      details: `Settled lounge tab ${tab.tabName} ($${tab.totalAmount.toFixed(2)}) via ${method}`,
      targetId: tabId,
    });
  },
});
