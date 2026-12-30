'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useHotelStore, initialRooms } from '@/store';
import type { HotelState, Room } from '@/store/types';

const STAFF_PUSH_PREFIXES = ['/admin', '/room-staff', '/stock-staff', '/staff'];
const PUBLIC_PULL_PREFIXES = ['/booking', '/rooms', '/guest'];
const SYNC_ROUTE_PREFIXES = [...STAFF_PUSH_PREFIXES, ...PUBLIC_PULL_PREFIXES];

const SYNTHETIC_INVENTORY_ID_RE = /^inv-/i;
const SYNTHETIC_RES_ID_RE = /^res-\d{3}$/i;
const SYNTHETIC_STAY_ID_RE = /^stay-\d{3}$/i;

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

function stripSyntheticInventory(
  items?: HotelState['inventory'],
  movements?: HotelState['inventoryMovements']
) {
  const safeItems = Array.isArray(items) ? items : [];
  const safeMovements = Array.isArray(movements) ? movements : [];
  const cleanedInv = safeItems.filter((item) => !SYNTHETIC_INVENTORY_ID_RE.test(item.id));
  const cleanedMov = safeMovements.filter(
    (m) => !SYNTHETIC_INVENTORY_ID_RE.test(m.inventoryItemId)
  );
  return {
    inventory: cleanedInv,
    inventoryMovements: cleanedMov,
    stripped: cleanedInv.length !== safeItems.length || cleanedMov.length !== safeMovements.length,
  };
}

function normalizeRemoteRooms(remoteRooms?: Room[]): { rooms: Room[]; migrated: boolean } {
  if (!Array.isArray(remoteRooms) || remoteRooms.length === 0) {
    return { rooms: initialRooms, migrated: true };
  }

  const byId = new Map<string, Room>();
  for (const r of remoteRooms) {
    byId.set(r.id, r);
  }

  const isLegacy =
    remoteRooms.some((r) => r.id.startsWith('room-apt-') || r.id.startsWith('room-30')) ||
    byId.get('room-101')?.category !== 'Executive Suite' ||
    byId.get('room-101')?.imageUrl !== initialRooms[0]?.imageUrl ||
    byId.get('room-208')?.imageUrl !== '/Smoothly Made Hotel Room Bed.png' ||
    byId.get('room-201')?.category !== 'Balcony Suite' ||
    byId.get('room-202')?.category !== 'Balcony Suite' ||
    byId.get('room-101')?.capacity !== 4 ||
    byId.get('room-201')?.capacity !== 4 ||
    byId.get('room-202')?.capacity !== 4 ||
    byId.get('room-102')?.capacity !== 2 ||
    byId.get('room-208')?.capacity !== 2 ||
    !byId.get('room-101')?.amenities?.includes('Free Gym') ||
    !byId.get('room-101')?.amenities?.includes('Living Room Area') ||
    !byId.get('room-201')?.amenities?.includes('Living Room Area') ||
    !byId.get('room-208')?.amenities?.includes('Free Laundry') ||
    !byId.has('room-208');

  if (!isLegacy && remoteRooms.length === initialRooms.length) {
    return { rooms: remoteRooms, migrated: false };
  }

  const merged = initialRooms.map((canonical) => {
    const prev = byId.get(canonical.id);
    if (prev && prev.category === canonical.category) {
      return {
        ...canonical,
        occupancyStatus: prev.occupancyStatus,
        housekeepingStatus: prev.housekeepingStatus,
      };
    }
    return canonical;
  });

  return { rooms: merged, migrated: true };
}

export function HotelStateSync() {
  const pathname = usePathname() || '/';
  const shouldSync = SYNC_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const canPushState = STAFF_PUSH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isApplyingRemoteRef = useRef(false);
  const hasBootstrappedRef = useRef(false);
  const lastSyncedAtRef = useRef(0);
  const lastLocalWriteAtRef = useRef(0);
  const inFlightPushesRef = useRef(0);
  const lastSerializedRef = useRef('');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!shouldSync) return;
    let cancelled = false;

    const pushToServer = async (snapshot: ReturnType<typeof extractSyncedData>) => {
      inFlightPushesRef.current += 1;
      try {
        const res = await fetch('/api/hotel-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: snapshot }),
        });
        if (!res.ok || cancelled) return;
        const result = (await res.json()) as { updatedAt?: number };
        if (typeof result.updatedAt === 'number') {
          lastSyncedAtRef.current = Math.max(lastSyncedAtRef.current, result.updatedAt);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        inFlightPushesRef.current = Math.max(0, inFlightPushesRef.current - 1);
      }
    };

    const pullFromServer = async (force = false) => {
      // Never overwrite a local staff click while a push is in flight or just happened
      if (inFlightPushesRef.current > 0) return;
      if (!force && Date.now() - lastLocalWriteAtRef.current < 4000) return;

      try {
        const stateRes = await fetch('/api/hotel-state', { cache: 'no-store' });
        if (!stateRes.ok || cancelled) return;
        if (inFlightPushesRef.current > 0) return;

        const payload = (await stateRes.json()) as {
          updatedAt?: number;
          data?: Partial<HotelState> | null;
        };

        if (
          payload &&
          typeof payload.updatedAt === 'number' &&
          payload.data &&
          payload.updatedAt > lastSyncedAtRef.current
        ) {
          const norm = normalizeRemoteRooms(payload.data.rooms);
          const nextPatch: Partial<HotelState> = {
            rooms: norm.rooms,
          };
          let migrated = norm.migrated;

          // Only apply operational slices when the server returned them (authenticated staff)
          if (Array.isArray(payload.data.inventory) || Array.isArray(payload.data.inventoryMovements)) {
            const cleanedInv = stripSyntheticInventory(
              payload.data.inventory,
              payload.data.inventoryMovements
            );
            nextPatch.inventory = cleanedInv.inventory;
            nextPatch.inventoryMovements = cleanedInv.inventoryMovements;
            if (cleanedInv.stripped) migrated = true;
          }

          if (Array.isArray(payload.data.reservations)) {
            const rawRes = payload.data.reservations;
            const cleanedRes = rawRes.filter(
              (r) =>
                !SYNTHETIC_RES_ID_RE.test(r.id) &&
                !r.reference?.startsWith('RES-VANCE') &&
                !r.guestName?.includes('Alexander Vance')
            );
            nextPatch.reservations = cleanedRes;
            if (cleanedRes.length !== rawRes.length) migrated = true;
          }

          if (Array.isArray(payload.data.activeStays)) {
            const rawStays = payload.data.activeStays;
            const cleanedStays = rawStays.filter(
              (s) => !SYNTHETIC_STAY_ID_RE.test(s.id) && !s.guestName?.includes('Alexander Vance')
            );
            nextPatch.activeStays = cleanedStays;
            if (cleanedStays.length !== rawStays.length) migrated = true;
          }

          if (Array.isArray(payload.data.maintenanceTasks)) {
            nextPatch.maintenanceTasks = payload.data.maintenanceTasks;
          }
          if (Array.isArray(payload.data.staffReports)) {
            nextPatch.staffReports = payload.data.staffReports;
          }
          if (Array.isArray(payload.data.staffMembers)) {
            nextPatch.staffMembers = payload.data.staffMembers;
          }
          if (Array.isArray(payload.data.notifications)) {
            nextPatch.notifications = payload.data.notifications;
          }
          if (Array.isArray(payload.data.auditLogs)) {
            nextPatch.auditLogs = payload.data.auditLogs;
          }

          isApplyingRemoteRef.current = true;
          try {
            useHotelStore.setState(nextPatch);
            lastSyncedAtRef.current = payload.updatedAt;
            lastSerializedRef.current = JSON.stringify(
              extractSyncedData(useHotelStore.getState())
            );
          } finally {
            isApplyingRemoteRef.current = false;
          }

          if (migrated && canPushState) {
            void pushToServer(extractSyncedData(useHotelStore.getState()));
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

    // Initial pull
    void pullFromServer(true);

    // Subscribe to local mutations and push to server (ONLY on authenticated staff/admin routes)
    const unsubscribe = useHotelStore.subscribe((state) => {
      if (!canPushState || isApplyingRemoteRef.current || !hasBootstrappedRef.current) return;

      const snapshot = extractSyncedData(state);
      const serialized = JSON.stringify(snapshot);
      if (serialized === lastSerializedRef.current) return;

      lastSerializedRef.current = serialized;
      lastLocalWriteAtRef.current = Date.now();

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void pushToServer(snapshot);
      }, 200);
    });

    // Live polling every 4s + immediate refresh on focus
    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullFromServer(false);
      }
    }, 4000);

    const handleFocus = () => {
      void pullFromServer(false);
    };

    window.addEventListener('focus', handleFocus);

    let roomSyncChannel: BroadcastChannel | null = null;
    let bookingChannel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        roomSyncChannel = new BroadcastChannel('paramount-room-sync');
        roomSyncChannel.onmessage = () => {
          setTimeout(() => void pullFromServer(true), 350);
        };
        bookingChannel = new BroadcastChannel('paramount-new-booking');
        bookingChannel.onmessage = () => {
          setTimeout(() => void pullFromServer(true), 350);
        };
      }
    } catch {
      // ignore if unsupported
    }

    return () => {
      cancelled = true;
      unsubscribe();
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
      if (roomSyncChannel) roomSyncChannel.close();
      if (bookingChannel) bookingChannel.close();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [shouldSync, canPushState]);

  return null;
}
