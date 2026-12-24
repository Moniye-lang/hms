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

    set((state) => ({
      rooms: state.rooms.map((room) => {
        if (room.id !== roomId && room.roomNumber !== roomId) return room;
        return {
          ...room,
          occupancyStatus: occupancy,
          housekeepingStatus: housekeeping ?? room.housekeepingStatus,
        };
      }),
    }));

    // Sync immediately to backend MongoDB booking room status so /booking reflects it across all devices
    if (typeof window !== 'undefined') {
      const targetKey = matched?.id || roomId;
      void fetch(`/api/rooms/${encodeURIComponent(targetKey)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupancyStatus: occupancy }),
      }).catch(() => {
        // Ignore transient network errors; HotelStateSync also persists state
      });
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
