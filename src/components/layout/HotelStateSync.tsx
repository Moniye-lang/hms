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

export const PORTAL_AUTHED_EVENT = 'paramount-portal-authed';
export const FORCE_HOTEL_PULL_EVENT = 'paramount-force-pull';

export function triggerHotelStatePull() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(FORCE_HOTEL_PULL_EVENT));
  }
}

type SyncedData = {
  rooms: HotelState['rooms'];
  reservations: HotelState['reservations'];
  activeStays: HotelState['activeStays'];
  inventory: HotelState['inventory'];
  inventoryMovements: HotelState['inventoryMovements'];
  maintenanceTasks: HotelState['maintenanceTasks'];
  staffReports: HotelState['staffReports'];
  staffMembers: HotelState['staffMembers'];
  notifications: HotelState['notifications'];
  auditLogs: HotelState['auditLogs'];
};

const SYNCED_KEYS: Array<keyof SyncedData> = [
  'rooms',
  'reservations',
  'activeStays',
  'inventory',
  'inventoryMovements',
  'maintenanceTasks',
  'staffReports',
  'staffMembers',
  'notifications',
  'auditLogs',
];

function extractSyncedData(state: HotelState): SyncedData {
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

function serializeSlices(data: SyncedData): Record<keyof SyncedData, string> {
  const out = {} as Record<keyof SyncedData, string>;
  for (const key of SYNCED_KEYS) {
    out[key] = JSON.stringify(data[key]);
  }
  return out;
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

  const tabIdRef = useRef(`tab-${Math.random().toString(36).slice(2, 10)}`);
  const isApplyingRemoteRef = useRef(false);
  const hasAuthedHydrationRef = useRef(false);
  const lastSyncedAtRef = useRef(0);
  const lastLocalWriteAtRef = useRef(0);
  const inFlightPushesRef = useRef(0);
  const lastSliceSerializedRef = useRef<Record<keyof SyncedData, string> | null>(null);
  const pendingDiffKeysRef = useRef<Set<keyof SyncedData>>(new Set());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!shouldSync) return;
    let cancelled = false;

    // Reset sync cursor whenever switching between public and staff/admin routes
    // so an earlier public-only pull NEVER blocks loading full authenticated data.
    lastSyncedAtRef.current = 0;
    if (canPushState) {
      hasAuthedHydrationRef.current = false;
    }

    const pushToServer = async (partialPayload: Partial<SyncedData>) => {
      if (Object.keys(partialPayload).length === 0) return;
      inFlightPushesRef.current += 1;
      try {
        const res = await fetch('/api/hotel-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: partialPayload }),
        });
        if (!res.ok || cancelled) return;
        const result = (await res.json()) as { updatedAt?: number };
        if (typeof result.updatedAt === 'number') {
          lastSyncedAtRef.current = Math.max(lastSyncedAtRef.current, result.updatedAt);
        }
        // Notify other open portal tabs (e.g. /admin & /admin/reservations) right after DB save
        try {
          if (typeof BroadcastChannel !== 'undefined') {
            const syncCh = new BroadcastChannel('paramount-room-sync');
            syncCh.postMessage({ senderId: tabIdRef.current, updatedAt: result.updatedAt });
            syncCh.close();
          }
        } catch {
          // ignore if unsupported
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
          authenticated?: boolean;
          data?: Partial<HotelState> | null;
        };

        if (!payload || typeof payload.updatedAt !== 'number' || !payload.data) {
          return;
        }

        const isAuthedPayload =
          Boolean(payload.authenticated) || Array.isArray(payload.data.reservations);
        const needsInitialAuthedHydration = canPushState && !hasAuthedHydrationRef.current && isAuthedPayload;
        const isNewer = payload.updatedAt > lastSyncedAtRef.current;
        const isForcedRefresh = force && isAuthedPayload && payload.updatedAt >= lastSyncedAtRef.current;

        if (isNewer || needsInitialAuthedHydration || isForcedRefresh) {
          const norm = normalizeRemoteRooms(payload.data.rooms);
          const nextPatch: Partial<HotelState> = {
            rooms: norm.rooms,
          };
          const migratedKeys: Array<keyof SyncedData> = [];
          if (norm.migrated) migratedKeys.push('rooms');

          // Apply operational slices whenever server returned authenticated state
          if (isAuthedPayload) {
            const cleanedInv = stripSyntheticInventory(
              payload.data.inventory,
              payload.data.inventoryMovements
            );
            nextPatch.inventory = cleanedInv.inventory;
            nextPatch.inventoryMovements = cleanedInv.inventoryMovements;
            if (cleanedInv.stripped) {
              migratedKeys.push('inventory', 'inventoryMovements');
            }

            const rawRes = Array.isArray(payload.data.reservations)
              ? payload.data.reservations
              : [];
            const cleanedRes = rawRes.filter(
              (r) =>
                !SYNTHETIC_RES_ID_RE.test(r.id) &&
                !r.reference?.startsWith('RES-VANCE') &&
                !r.guestName?.includes('Alexander Vance')
            );
            nextPatch.reservations = cleanedRes;
            if (cleanedRes.length !== rawRes.length) migratedKeys.push('reservations');

            const rawStays = Array.isArray(payload.data.activeStays)
              ? payload.data.activeStays
              : [];
            const cleanedStays = rawStays.filter(
              (s) => !SYNTHETIC_STAY_ID_RE.test(s.id) && !s.guestName?.includes('Alexander Vance')
            );
            nextPatch.activeStays = cleanedStays;
            if (cleanedStays.length !== rawStays.length) migratedKeys.push('activeStays');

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
          }

          isApplyingRemoteRef.current = true;
          try {
            useHotelStore.setState(nextPatch);
            if (isAuthedPayload) {
              hasAuthedHydrationRef.current = true;
              lastSyncedAtRef.current = payload.updatedAt;
            } else if (!canPushState) {
              // On public pages only track room timestamp; staff routes wait for authed pull
              lastSyncedAtRef.current = payload.updatedAt;
            }
            lastSliceSerializedRef.current = serializeSlices(
              extractSyncedData(useHotelStore.getState())
            );
          } finally {
            isApplyingRemoteRef.current = false;
          }

          if (migratedKeys.length > 0 && canPushState && isAuthedPayload) {
            const snapshot = extractSyncedData(useHotelStore.getState());
            const migrationPatch: Partial<SyncedData> = {};
            for (const k of migratedKeys) {
              (migrationPatch as Record<string, unknown>)[k] = snapshot[k];
            }
            void pushToServer(migrationPatch);
          }
        }
      } catch {
        // Ignore transient network errors; local state remains intact
      }
    };

    // Initial pull
    void pullFromServer(true);

    // Subscribe to local mutations and push ONLY changed slices (strictly after authed hydration)
    const unsubscribe = useHotelStore.subscribe((state) => {
      if (!canPushState || isApplyingRemoteRef.current || !hasAuthedHydrationRef.current) return;

      const snapshot = extractSyncedData(state);
      const nextSerialized = serializeSlices(snapshot);
      const prevSerialized = lastSliceSerializedRef.current;

      const changedKeys: Array<keyof SyncedData> = [];
      for (const key of SYNCED_KEYS) {
        if (!prevSerialized || nextSerialized[key] !== prevSerialized[key]) {
          changedKeys.push(key);
        }
      }

      if (changedKeys.length === 0) return;

      lastSliceSerializedRef.current = nextSerialized;
      lastLocalWriteAtRef.current = Date.now();
      for (const key of changedKeys) {
        pendingDiffKeysRef.current.add(key);
      }

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        const latestSnapshot = extractSyncedData(useHotelStore.getState());
        const diffPayload: Partial<SyncedData> = {};
        const keysToFlush = Array.from(pendingDiffKeysRef.current);
        pendingDiffKeysRef.current.clear();
        for (const key of keysToFlush) {
          (diffPayload as Record<string, unknown>)[key] = latestSnapshot[key];
        }
        void pushToServer(diffPayload);
      }, 150);
    });

    // Live polling every 4s + immediate refresh on focus, auth completion, or manual force pull
    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullFromServer(false);
      }
    }, 4000);

    const handleFocus = () => {
      void pullFromServer(true);
    };

    const handleAuthedOrForcePull = () => {
      lastSyncedAtRef.current = 0;
      void pullFromServer(true);
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener(PORTAL_AUTHED_EVENT, handleAuthedOrForcePull);
    window.addEventListener(FORCE_HOTEL_PULL_EVENT, handleAuthedOrForcePull);

    let roomSyncChannel: BroadcastChannel | null = null;
    let bookingChannel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        roomSyncChannel = new BroadcastChannel('paramount-room-sync');
        roomSyncChannel.onmessage = (evt) => {
          if (evt?.data?.senderId && evt.data.senderId === tabIdRef.current) return;
          setTimeout(() => void pullFromServer(true), 200);
        };
        bookingChannel = new BroadcastChannel('paramount-new-booking');
        bookingChannel.onmessage = () => {
          setTimeout(() => void pullFromServer(true), 250);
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
      window.removeEventListener(PORTAL_AUTHED_EVENT, handleAuthedOrForcePull);
      window.removeEventListener(FORCE_HOTEL_PULL_EVENT, handleAuthedOrForcePull);
      if (roomSyncChannel) roomSyncChannel.close();
      if (bookingChannel) bookingChannel.close();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [shouldSync, canPushState]);

  // Also force a fresh pull whenever navigating between staff/admin pages (e.g. /admin -> /admin/reservations)
  useEffect(() => {
    if (!canPushState) return;
    triggerHotelStatePull();
  }, [pathname, canPushState]);

  return null;
}
