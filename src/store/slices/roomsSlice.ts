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
