/**
 * In-App Notification System Slice
 */

import type { StateCreator } from 'zustand';
import type { HotelState, AppNotification } from '../types';
import { initialNotifications } from '../seedData';

export interface NotificationSlice {
  notifications: AppNotification[];
  addNotification: (notification: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearNotifications: () => void;
}

export const createNotificationSlice: StateCreator<HotelState, [], [], NotificationSlice> = (set) => ({
  notifications: initialNotifications,

  addNotification: (notificationData: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>) => {
    const id = `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newNotif: AppNotification = {
      ...notificationData,
      id,
      timestamp: new Date().toISOString(),
      isRead: false,
    };

    set((state) => ({
      notifications: [newNotif, ...state.notifications],
    }));
  },

  markNotificationAsRead: (id: string) => {
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, isRead: true } : n
      ),
    }));
  },

  markAllNotificationsAsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
    }));
  },

  clearNotifications: () => {
    set({ notifications: [] });
  },
});
