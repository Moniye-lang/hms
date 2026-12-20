'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useHotelStore } from '@/store';
import type { HotelState } from '@/store/types';

const SYNC_ROUTE_PREFIXES = ['/admin', '/room-staff', '/stock-staff', '/staff', '/booking', '/spaces', '/guest'];

function extractSyncedData(state: HotelState) {
  return {
    rooms: state.rooms,
    reservations: state.reservations,
    activeStays: state.activeStays,
    inventory: state.inventory,
    inventoryMovements: state.inventoryMovements,
    maintenanceTasks: state.maintenanceTasks,
    staffReports: state.staffReports,
    staffMembers: state.staffMembers,
    notifications: state.notifications,
    auditLogs: state.auditLogs,
  };
}

export function HotelStateSync() {
  const pathname = usePathname() || '/';
  const shouldSync = SYNC_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isApplyingRemoteRef = useRef(false);
  const hasBootstrappedRef = useRef(false);
  const lastSyncedAtRef = useRef(0);
  const lastSerializedRef = useRef('');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!shouldSync) return;
    let cancelled = false;

    const pullFromServer = async () => {
      try {
        const res = await fetch('/api/hotel-state', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const payload = (await res.json()) as {
          updatedAt?: number;
          data?: Partial<HotelState> | null;
        };

        if (
          payload &&
          typeof payload.updatedAt === 'number' &&
          payload.data &&
          payload.updatedAt > lastSyncedAtRef.current
        ) {
          isApplyingRemoteRef.current = true;
          try {
            useHotelStore.setState(payload.data);
            lastSyncedAtRef.current = payload.updatedAt;
            lastSerializedRef.current = JSON.stringify(
              extractSyncedData(useHotelStore.getState())
            );
          } finally {
            isApplyingRemoteRef.current = false;
          }
        } else if (!hasBootstrappedRef.current) {
          lastSerializedRef.current = JSON.stringify(
            extractSyncedData(useHotelStore.getState())
          );
        }
      } catch {
        // Ignore transient network errors; local state remains intact
      } finally {
        hasBootstrappedRef.current = true;
      }
    };

    const pushToServer = async (snapshot: ReturnType<typeof extractSyncedData>) => {
      try {
        const res = await fetch('/api/hotel-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: snapshot }),
        });
        if (!res.ok || cancelled) return;
        const result = (await res.json()) as { updatedAt?: number };
        if (typeof result.updatedAt === 'number') {
          lastSyncedAtRef.current = result.updatedAt;
        }
      } catch {
        // Ignore transient network errors
      }
    };

    // Initial pull
    void pullFromServer();

    // Subscribe to local mutations and push to server
    const unsubscribe = useHotelStore.subscribe((state) => {
      if (isApplyingRemoteRef.current || !hasBootstrappedRef.current) return;

      const snapshot = extractSyncedData(state);
      const serialized = JSON.stringify(snapshot);
      if (serialized === lastSerializedRef.current) return;

      lastSerializedRef.current = serialized;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void pushToServer(snapshot);
      }, 300);
    });

    // Background polling every 8s + immediate refresh on focus/visibility
    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullFromServer();
      }
    }, 8000);

    const handleFocus = () => {
      void pullFromServer();
    };

    window.addEventListener('focus', handleFocus);

    return () => {
      cancelled = true;
      unsubscribe();
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [shouldSync]);

  return null;
}
