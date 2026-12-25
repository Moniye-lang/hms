/**
 * Rooms & Housekeeping Dual State Machine Slice
 */

import type { StateCreator } from 'zustand';
import type { HotelState, Room, RoomOccupancyStatus, HousekeepingStatus } from '../types';
import { initialRooms } from '../seedData';

export interface RoomsSlice {
  rooms: Room[];
  updateRoomStatus: (roomId: string, occupancy: RoomOccupancyStatus, housekeeping?: HousekeepingStatus) => void;
  updateHousekeepingStatus: (roomId: string, housekeeping: HousekeepingStatus) => void;
}

export const createRoomsSlice: StateCreator<HotelState, [], [], RoomsSlice> = (set, get) => ({
  rooms: initialRooms,

  updateRoomStatus: (roomId: string, occupancy: RoomOccupancyStatus, housekeeping?: HousekeepingStatus) => {
    const matched = get().rooms.find((r) => r.id === roomId || r.roomNumber === roomId);
    const matchedId = matched?.id || roomId;
    const matchedNum = matched?.roomNumber || roomId;

    set((state) => ({
      rooms: state.rooms.map((room) => {
        if (room.id !== roomId && room.roomNumber !== roomId) return room;
        return {
          ...room,
          occupancyStatus: occupancy,
          housekeepingStatus: housekeeping ?? room.housekeepingStatus,
        };
      }),
      // When staff explicitly frees a room to AVAILABLE, clear any stale pending/confirmed reservations holding it
      reservations:
        occupancy === 'AVAILABLE'
          ? state.reservations.map((res) =>
              (res.roomId === matchedId || res.roomNumber === matchedNum) &&
              (res.status === 'pending' || res.status === 'confirmed')
                ? { ...res, status: 'checked_out' }
                : res
            )
          : state.reservations,
    }));

    // Sync immediately to backend MongoDB booking room status + notify other open tabs
    if (typeof window !== 'undefined') {
      void fetch(`/api/rooms/${encodeURIComponent(matchedId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupancyStatus: occupancy }),
      }).catch(() => {
        // Ignore transient network errors; HotelStateSync also persists state
      });

      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('paramount-room-sync');
          bc.postMessage({ roomId: matchedId, occupancy });
          bc.close();
        }
      } catch {
        // ignore if unsupported
      }
    }

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'ROOM_STATUS_UPDATED',
      department: 'front_desk',
      details: `Room ${roomId} updated to occupancy: ${occupancy}${housekeeping ? `, housekeeping: ${housekeeping}` : ''}`,
      targetId: roomId,
    });
  },

  updateHousekeepingStatus: (roomId: string, housekeeping: HousekeepingStatus) => {
    set((state) => ({
      rooms: state.rooms.map((room) => {
        if (room.id !== roomId && room.roomNumber !== roomId) return room;
        return {
          ...room,
          housekeepingStatus: housekeeping,
        };
      }),
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'HOUSEKEEPING_STATUS_UPDATED',
      department: 'housekeeping',
      details: `Room ${roomId} housekeeping status set to ${housekeeping}`,
      targetId: roomId,
    });
  },
});
