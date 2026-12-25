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

      // Maintenance & Guest Auth (starts clean with no synthetic data)
      maintenanceTasks: [],
      addMaintenanceTask: (task) =>
        set((state) => ({
          maintenanceTasks: [
            {
              ...task,
              id: `maint-${Date.now()}`,
              status: 'open',
              createdAt: new Date().toISOString(),
            },
            ...state.maintenanceTasks,
          ],
        })),
      updateMaintenanceStatus: (taskId, status) =>
        set((state) => ({
          maintenanceTasks: state.maintenanceTasks.map((t) =>
            t.id === taskId ? { ...t, status } : t
          ),
        })),
      staffReports: [],
      submitStaffReport: (report) => {
        const createdAt = new Date().toISOString();
        set((state) => ({
          staffReports: [
            {
              ...report,
              id: `report-${Date.now()}`,
              status: 'pending',
              createdAt,
            },
            ...state.staffReports,
          ],
        }));
        const deptLabel =
          report.department === 'room_management'
            ? 'Room Management Staff'
            : 'Stock Report Staff';
        get().addNotification({
          type: 'system',
          title: `New ${deptLabel} Report`,
          message: `${report.reportedBy}: ${report.title}`,
          priority: report.priority === 'urgent' ? 'high' : 'medium',
        });
      },
      markStaffReportReviewed: (reportId) =>
        set((state) => ({
          staffReports: state.staffReports.map((r) =>
            r.id === reportId
              ? { ...r, status: 'reviewed', reviewedAt: new Date().toISOString() }
              : r
          ),
        })),
      staffMembers: initialStaffMembers,
      addStaffMember: (member) =>
        set((state) => ({
          staffMembers: [
            {
              ...member,
              id: `staff-${Date.now()}`,
            },
            ...state.staffMembers,
          ],
        })),
      toggleStaffMemberActive: (staffId) =>
        set((state) => ({
          staffMembers: state.staffMembers.map((m) =>
            m.id === staffId ? { ...m, isActive: !m.isActive } : m
          ),
        })),
      guestSession: null,
      signInGuest: (session) =>
        set({
          guestSession: {
            ...session,
            id: `guest-auth-${Date.now()}`,
            signedInAt: new Date().toISOString(),
          },
        }),
      signOutGuest: () => set({ guestSession: null }),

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
      name: 'paramount-place-oyo-v8',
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
        maintenanceTasks: state.maintenanceTasks,
        staffReports: state.staffReports,
        staffMembers: state.staffMembers,
        guestSession: state.guestSession,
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
