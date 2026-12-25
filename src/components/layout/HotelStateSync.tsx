'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useHotelStore, initialRooms } from '@/store';
import type { HotelState, Room, RoomOccupancyStatus } from '@/store/types';

const SYNC_ROUTE_PREFIXES = ['/admin', '/room-staff', '/stock-staff', '/staff', '/booking', '/guest', '/rooms'];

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

function mapDbStatusToOccupancy(status: string): RoomOccupancyStatus {
  const s = (status || '').toLowerCase();
  if (s === 'occupied') return 'OCCUPIED';
  if (s === 'reserved') return 'RESERVED';
  if (s === 'maintenance') return 'OUT_OF_SERVICE';
  return 'AVAILABLE';
}

const SYNTHETIC_INVENTORY_ID_RE = /^inv-(meat|pro|dai|dry|bev|spi|win|ame|veg|sea|bar|kit)-\d{3}$/i;

function stripSyntheticInventory(items?: HotelState['inventory']) {
  if (!Array.isArray(items)) return { inventory: [] as HotelState['inventory'], stripped: false };
  const cleaned = items.filter((item) => !SYNTHETIC_INVENTORY_ID_RE.test(item.id));
  return { inventory: cleaned, stripped: cleaned.length !== items.length };
}

function normalizeRemoteRooms(remoteRooms?: Room[]): { rooms: Room[]; migrated: boolean } {
  if (!Array.isArray(remoteRooms) || remoteRooms.length === 0) {
    return { rooms: initialRooms, migrated: true };
  }

  const byId = new Map<string, Room>();
  for (const r of remoteRooms) {
    byId.set(r.id, r);
  }

  // Detect stale pre-update room schemas (e.g. Apt 1, old 301-303, old 201-202=Executive Suite)
  const isLegacy =
    remoteRooms.some((r) => r.id.startsWith('room-apt-') || r.id.startsWith('room-30')) ||
    byId.get('room-101')?.category !== 'Executive Suite' ||
    byId.get('room-201')?.category !== 'Balcony Suite' ||
    byId.get('room-202')?.category !== 'Balcony Suite' ||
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
  const isApplyingRemoteRef = useRef(false);
  const hasBootstrappedRef = useRef(false);
  const lastSyncedAtRef = useRef(0);
  const lastLocalWriteAtRef = useRef(0);
  const lastSerializedRef = useRef('');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!shouldSync) return;
    let cancelled = false;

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

    const pullFromServer = async (force = false) => {
      if (!force && Date.now() - lastLocalWriteAtRef.current < 2500) {
        return;
      }
      try {
        const [stateRes, roomsRes] = await Promise.all([
          fetch('/api/hotel-state', { cache: 'no-store' }),
          fetch('/api/rooms', { cache: 'no-store' }).catch(() => null),
        ]);
        if (cancelled) return;

        let migratedRooms = false;
        let nextData: Partial<HotelState> | null = null;
        let nextUpdatedAt = lastSyncedAtRef.current;

        if (stateRes.ok) {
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
            const cleanedInv = stripSyntheticInventory(payload.data.inventory);
            migratedRooms = norm.migrated || cleanedInv.stripped;
            nextData = {
              ...payload.data,
              rooms: norm.rooms,
              inventory: cleanedInv.inventory,
            };
            nextUpdatedAt = payload.updatedAt;
          }
        }

        // Overlay authoritative MongoDB room occupancy statuses from /api/rooms
        let backendRoomsMap: Map<string, RoomOccupancyStatus> | null = null;
        if (roomsRes && roomsRes.ok) {
          const rPayload = (await roomsRes.json()) as {
            rooms?: Array<{ id: string; roomNumber: string; status: string }>;
          };
          if (Array.isArray(rPayload.rooms) && rPayload.rooms.length > 0) {
            backendRoomsMap = new Map();
            for (const br of rPayload.rooms) {
              const occ = mapDbStatusToOccupancy(br.status);
              backendRoomsMap.set(br.id, occ);
              backendRoomsMap.set(br.roomNumber, occ);
            }
          }
        }

        const currentRooms = nextData?.rooms || useHotelStore.getState().rooms;
        const normCurrent = normalizeRemoteRooms(currentRooms);
        let finalRooms = normCurrent.rooms;
        let roomStatusChanged = normCurrent.migrated;

        if (backendRoomsMap) {
          finalRooms = finalRooms.map((room) => {
            const dbOcc = backendRoomsMap!.get(room.id) ?? backendRoomsMap!.get(room.roomNumber);
            if (dbOcc && dbOcc !== room.occupancyStatus) {
              roomStatusChanged = true;
              return { ...room, occupancyStatus: dbOcc };
            }
            return room;
          });
        }

        if (nextData || roomStatusChanged) {
          isApplyingRemoteRef.current = true;
          try {
            useHotelStore.setState({
              ...(nextData || {}),
              rooms: finalRooms,
            });
            lastSyncedAtRef.current = nextUpdatedAt;
            lastSerializedRef.current = JSON.stringify(
              extractSyncedData(useHotelStore.getState())
            );
          } finally {
            isApplyingRemoteRef.current = false;
          }

          if (migratedRooms) {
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
    void pullFromServer();

    // Subscribe to local mutations and push to server
    const unsubscribe = useHotelStore.subscribe((state) => {
      if (isApplyingRemoteRef.current || !hasBootstrappedRef.current) return;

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
      }, 250);
    });

    // Live polling every 4s + immediate refresh on focus/visibility
    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullFromServer();
      }
    }, 4000);

    const handleFocus = () => {
      void pullFromServer();
    };

    window.addEventListener('focus', handleFocus);

    let roomSyncChannel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        roomSyncChannel = new BroadcastChannel('paramount-room-sync');
        roomSyncChannel.onmessage = () => {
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
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [shouldSync]);

  return null;
}
