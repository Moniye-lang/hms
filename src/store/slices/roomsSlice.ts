/**
 * Rooms & Housekeeping Dual State Machine Slice
 */

import type { StateCreator } from 'zustand';
import type { HotelState, Room, RoomOccupancyStatus, HousekeepingStatus } from '../types';
import { initialRooms } from '../seedData';
import { emitStaffLogUpdated, logStaffActivity } from '@/lib/logStaffActivity';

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
      // When staff explicitly frees a room to AVAILABLE, clear any active/confirmed reservations and stays holding it
      reservations:
        occupancy === 'AVAILABLE'
          ? state.reservations.map((res) =>
              (res.roomId === matchedId || res.roomNumber === matchedNum) &&
              (res.status === 'pending' || res.status === 'confirmed' || res.status === 'checked_in')
                ? { ...res, status: 'checked_out' }
                : res
            )
          : state.reservations,
      activeStays:
        occupancy === 'AVAILABLE'
          ? state.activeStays.map((st) =>
              (st.roomId === matchedId || st.roomNumber === matchedNum) && st.status === 'active'
                ? {
                    ...st,
                    status: 'completed',
                    accessCodeStatus: 'EXPIRED',
                    checkOutTime: new Date().toISOString(),
                  }
                : st
            )
          : state.activeStays,
    }));

    // Sync immediately to backend MongoDB booking room status + notify other open tabs
    if (typeof window !== 'undefined') {
      void fetch(`/api/rooms/${encodeURIComponent(matchedId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupancyStatus: occupancy }),
      })
        .then((res) => {
          if (res.ok) emitStaffLogUpdated();
        })
        .catch(() => {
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
    const matched = get().rooms.find((r) => r.id === roomId || r.roomNumber === roomId);
    const roomLabel = matched ? `Room ${matched.roomNumber}` : roomId;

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
      details: `${roomLabel} housekeeping status set to ${housekeeping}`,
      targetId: roomId,
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'room',
      action: 'Updated Housekeeping',
      details: `${roomLabel} housekeeping marked ${housekeeping}.`,
      targetRef: roomLabel,
    });
  },
});
