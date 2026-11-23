/**
 * The Grand Paramount Hotel Management System
 * Master Zustand Store Export with Persistence & Reset
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useEffect, useState } from 'react';
import type { HotelState } from './types';
import { createAuthSlice } from './slices/authSlice';
import { createRoomsSlice } from './slices/roomsSlice';
import { createReservationsSlice } from './slices/reservationsSlice';
import { createLedgerSlice } from './slices/ledgerSlice';
import { createRestaurantSlice } from './slices/restaurantSlice';
import { createLoungeSlice } from './slices/loungeSlice';
import { createInventorySlice } from './slices/inventorySlice';
import { createAuditSlice } from './slices/auditSlice';
import { createNotificationSlice } from './slices/notificationSlice';
import {
  initialRooms,
  initialReservations,
  initialStays,
  initialOrders,
  initialRestaurantMenuItems,
  initialLoungeMenuItems,
  initialInventoryItems,
  initialStaffMembers,
  initialFolios,
  initialLoungeTabs,
  initialNotifications,
  initialAuditLogs,
} from './seedData';

// Fallback memory storage for non-browser/SSR/test environments
const inMemoryStorageMap: Record<string, string> = {};
const memoryStorage = {
  getItem: (key: string) => inMemoryStorageMap[key] ?? null,
  setItem: (key: string, value: string) => {
    inMemoryStorageMap[key] = value;
  },
  removeItem: (key: string) => {
    delete inMemoryStorageMap[key];
  },
};

export const useHotelStore = create<HotelState>()(
  persist(
    (set, get, api) => ({
      ...createAuthSlice(set, get, api),
      ...createRoomsSlice(set, get, api),
      ...createReservationsSlice(set, get, api),
      ...createLedgerSlice(set, get, api),
      ...createRestaurantSlice(set, get, api),
      ...createLoungeSlice(set, get, api),
      ...createInventorySlice(set, get, api),
      ...createAuditSlice(set, get, api),
      ...createNotificationSlice(set, get, api),

      resetDemoData: () => {
        const defaultAdmin = initialStaffMembers[0];
        set({
          currentRole: 'owner_admin',
          currentUser: {
            id: defaultAdmin.id,
            name: defaultAdmin.name,
            email: defaultAdmin.email,
            role: defaultAdmin.role,
            department: defaultAdmin.department,
          },
          rooms: initialRooms,
          reservations: initialReservations,
          activeStays: initialStays,
          restaurantOrders: initialOrders.filter((o) => o.department === 'restaurant'),
          loungeOrders: initialOrders.filter((o) => o.department === 'lounge'),
          loungeTabs: initialLoungeTabs,
          restaurantMenuItems: initialRestaurantMenuItems,
          loungeMenuItems: initialLoungeMenuItems,
          inventory: initialInventoryItems,
          inventoryMovements: [],
          folios: initialFolios,
          notifications: initialNotifications,
          auditLogs: initialAuditLogs,
        });

        get().recordAudit({
          userId: defaultAdmin.id,
          userName: defaultAdmin.name,
          role: 'owner_admin',
          action: 'DEMO_DATA_RESET',
          department: 'management',
          details: 'Restored full application database state to initial seed dataset.',
        });

        get().addNotification({
          type: 'system',
          title: 'Demo Data Reset',
          message: 'The Grand Paramount hotel state has been restored to factory seed demo values.',
          priority: 'medium',
        });
      },
    }),
    {
      name: 'grand-paramount-hotel-store',
      storage: createJSONStorage(() => (typeof window !== 'undefined' && window.localStorage ? window.localStorage : memoryStorage)),
      partialize: (state) => ({
        currentRole: state.currentRole,
        currentUser: state.currentUser,
        rooms: state.rooms,
        reservations: state.reservations,
        activeStays: state.activeStays,
        restaurantOrders: state.restaurantOrders,
        loungeOrders: state.loungeOrders,
        loungeTabs: state.loungeTabs,
        restaurantMenuItems: state.restaurantMenuItems,
        loungeMenuItems: state.loungeMenuItems,
        inventory: state.inventory,
        inventoryMovements: state.inventoryMovements,
        folios: state.folios,
        notifications: state.notifications,
        auditLogs: state.auditLogs,
      }),
    }
  )
);

/**
 * SSR-safe hydration hook to prevent hydration mismatch in Next.js App Router
 */
export function useHydratedHotelStore<T>(selector: (state: HotelState) => T): T | undefined {
  const [hasHydrated, setHasHydrated] = useState(false);
  const selectedState = useHotelStore(selector);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  if (!hasHydrated) {
    return undefined;
  }

  return selectedState;
}

export * from './types';
export * from './seedData';
