import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getMongoDb, isMongoConfigured } from '@/server/mongodb';
import { db as bookingDb, type DbBooking, type DbBookingStatus, type DbRoomStatus } from '@/server/db';
import { initialRooms } from '@/store/seedData';
import { getVerifiedPortalActor, requirePortalSession } from '@/server/portalGuard';
import { appendStaffLog } from '@/server/staffLogs';
import {
  DEFAULT_CHECKOUT_TIME,
  formatCheckoutTime12h,
  getCheckoutDeadlineMs,
  isStayDueForAutoCheckout,
} from '@/lib/dateUtils';
import {
  emailProvider,
  buildCheckoutAppreciationEmail,
} from '@/server/email';

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapOccupancyToDbStatus(occ?: string): DbRoomStatus | null {
  const s = (occ || '').toUpperCase();
  if (s === 'AVAILABLE') return 'available';
  if (s === 'RESERVED') return 'reserved';
  if (s === 'OCCUPIED') return 'occupied';
  if (s === 'OUT_OF_SERVICE') return 'maintenance';
  return null;
}

function mapDbStatusToOccupancy(status?: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'occupied') return 'OCCUPIED';
  if (s === 'reserved') return 'RESERVED';
  if (s === 'maintenance') return 'OUT_OF_SERVICE';
  return 'AVAILABLE';
}

const SYNTHETIC_INV_RE = /^inv-/i;
const SYNTHETIC_RES_RE = /^res-\d{3}$/i;
const SYNTHETIC_STAY_RE = /^stay-\d{3}$/i;

function sanitizeHotelStateData(data: Record<string, unknown> | null): {
  data: Record<string, unknown> | null;
  changed: boolean;
} {
  if (!data) return { data: null, changed: false };
  let next = data;
  let changed = false;

  // 1. Normalize rooms strictly to the 17 canonical Paramount Place rooms
  if (Array.isArray(data.rooms)) {
    const rawRooms = data.rooms as Array<Record<string, unknown>>;
    const byId = new Map<string, Record<string, unknown>>();
    for (const r of rawRooms) {
      byId.set(String(r.id || ''), r);
    }
    const isLegacyRooms =
      rawRooms.length !== initialRooms.length ||
      rawRooms.some((r) => {
        const id = String(r.id || '');
        return id.startsWith('room-apt-') || id.startsWith('room-30');
      }) ||
      byId.get('room-101')?.category !== 'Executive Suite' ||
      byId.get('room-101')?.imageUrl !== initialRooms[0]?.imageUrl ||
      byId.get('room-208')?.imageUrl !== '/Smoothly Made Hotel Room Bed.png' ||
      byId.get('room-201')?.category !== 'Balcony Suite' ||
      byId.get('room-202')?.category !== 'Balcony Suite' ||
      Number(byId.get('room-101')?.capacity) !== 4 ||
      Number(byId.get('room-201')?.capacity) !== 4 ||
      Number(byId.get('room-202')?.capacity) !== 4 ||
      Number(byId.get('room-102')?.capacity) !== 2 ||
      Number(byId.get('room-208')?.capacity) !== 2 ||
      !Array.isArray(byId.get('room-101')?.amenities) ||
      !(byId.get('room-101')?.amenities as string[]).includes('Free Gym') ||
      !(byId.get('room-101')?.amenities as string[]).includes('Living Room Area') ||
      !Array.isArray(byId.get('room-201')?.amenities) ||
      !(byId.get('room-201')?.amenities as string[]).includes('Living Room Area') ||
      !Array.isArray(byId.get('room-208')?.amenities) ||
      !(byId.get('room-208')?.amenities as string[]).includes('Free Laundry') ||
      !byId.has('room-208');

    if (isLegacyRooms) {
      const normalizedRooms = initialRooms.map((canonical) => {
        const prev = byId.get(canonical.id);
        if (prev && prev.category === canonical.category) {
          return {
            ...canonical,
            occupancyStatus: prev.occupancyStatus || canonical.occupancyStatus,
            housekeepingStatus: prev.housekeepingStatus || canonical.housekeepingStatus,
          };
        }
        return canonical;
      });
      next = { ...next, rooms: normalizedRooms };
      changed = true;
    }
  }

  // 2. Strip all synthetic seed inventory items and movements
  if (Array.isArray(data.inventory)) {
    const cleanedInv = (data.inventory as Array<{ id?: string }>).filter(
      (i) => !SYNTHETIC_INV_RE.test(String(i?.id || ''))
    );
    if (cleanedInv.length !== data.inventory.length) {
      next = { ...next, inventory: cleanedInv };
      changed = true;
    }
  }
  if (Array.isArray(data.inventoryMovements)) {
    const cleanedMov = (data.inventoryMovements as Array<{ inventoryItemId?: string }>).filter(
      (m) => !SYNTHETIC_INV_RE.test(String(m?.inventoryItemId || ''))
    );
    if (cleanedMov.length !== data.inventoryMovements.length) {
      next = { ...next, inventoryMovements: cleanedMov };
      changed = true;
    }
  }

  // 3. Strip legacy synthetic demo reservations & stays (res-001..res-022 / Alexander Vance)
  if (Array.isArray(data.reservations)) {
    const cleanedRes = (
      data.reservations as Array<{ id?: string; reference?: string; guestName?: string }>
    ).filter((r) => {
      const id = String(r?.id || '');
      const ref = String(r?.reference || '');
      const name = String(r?.guestName || '');
      return (
        !SYNTHETIC_RES_RE.test(id) &&
        !ref.startsWith('RES-VANCE') &&
        !name.includes('Alexander Vance')
      );
    });
    if (cleanedRes.length !== data.reservations.length) {
      next = { ...next, reservations: cleanedRes };
      changed = true;
    }
  }

  if (Array.isArray(data.activeStays)) {
    const cleanedStays = (
      data.activeStays as Array<{ id?: string; guestName?: string }>
    ).filter(
      (s) =>
        !SYNTHETIC_STAY_RE.test(String(s?.id || '')) &&
        !String(s?.guestName || '').includes('Alexander Vance')
    );
    if (cleanedStays.length !== data.activeStays.length) {
      next = { ...next, activeStays: cleanedStays };
      changed = true;
    }
  }

  return { data: next, changed };
}

function mapRoomTypeIdToCategory(roomTypeId?: string): string {
  if (roomTypeId === 'rt-grand') return 'Executive Suite';
  if (roomTypeId === 'rt-apartment') return 'Balcony Suite';
  if (roomTypeId === 'rt-executive') return 'Deluxe';
  return 'Classic';
}

function mapBookingStatusToReservationStatus(status: DbBookingStatus): string {
  if (status === 'pre_checked_in') return 'confirmed';
  return status;
}

function mapBookingStatusToPaymentStatus(status: DbBookingStatus): string {
  if (status === 'confirmed' || status === 'pre_checked_in' || status === 'checked_in' || status === 'checked_out') {
    return 'paid';
  }
  if (status === 'cancelled') return 'refunded';
  return 'pending';
}

const RESERVATION_STATUS_RANK: Record<string, number> = {
  pending: 1,
  confirmed: 2,
  checked_in: 3,
  checked_out: 4,
  cancelled: 5,
};

function dbBookingToReservation(b: DbBooking): Record<string, unknown> {
  const matchedRoom =
    (b.roomId ? initialRooms.find((r) => r.id === b.roomId) : undefined) ||
    (b.roomNumber
      ? initialRooms.find(
          (r) => r.roomNumber.toLowerCase() === String(b.roomNumber).toLowerCase()
        )
      : undefined);

  return {
    id: b.id,
    reference: b.reference,
    guestId: `guest-${b.id.slice(-6)}`,
    guestName: b.guestName,
    guestEmail: b.guestEmail,
    guestPhone: b.guestPhone,
    roomId: matchedRoom?.id || b.roomId || '',
    roomNumber: b.roomNumber || matchedRoom?.roomNumber || '',
    roomCategory: matchedRoom?.category || mapRoomTypeIdToCategory(b.roomTypeId),
    checkInDate: b.checkIn,
    checkOutDate: b.checkOut,
    numberOfGuests: b.guestsCount || 2,
    totalAmount: b.totalPrice,
    depositPaid: typeof b.depositPaid === 'number' ? b.depositPaid : b.totalPrice,
    paymentStatus: b.paymentStatus || mapBookingStatusToPaymentStatus(b.status),
    paymentMethod: b.paymentMethod || 'bank_transfer',
    paymentTag: b.paymentTag || '',
    status: mapBookingStatusToReservationStatus(b.status),
    bookingSource: 'direct_web',
    specialRequests: b.specialRequests,
    accessCode: b.reference,
    createdAt: b.createdAt,
  };
}

function mergeBookingDbIntoHotelState(
  data: Record<string, unknown> | null,
  stateUpdatedAt: number
): { data: Record<string, unknown>; updatedAt: number; changed: boolean } {
  const baseData: Record<string, unknown> = data
    ? { ...data }
    : {
        rooms: initialRooms,
        reservations: [],
        activeStays: [],
        inventory: [],
        inventoryMovements: [],
        maintenanceTasks: [],
        staffReports: [],
        notifications: [],
        auditLogs: [],
      };
  let changed = false;
  let nextUpdatedAt = stateUpdatedAt;

  // Track active in-house stays so stale bookingDb snapshots never regress OCCUPIED/checked_in
  const activeStayResIds = new Set<string>();
  const activeStayRoomKeys = new Set<string>();
  if (Array.isArray(baseData.activeStays)) {
    for (const s of baseData.activeStays as Array<{
      reservationId?: string;
      roomId?: string;
      roomNumber?: string;
      status?: string;
    }>) {
      if (s?.status === 'active') {
        if (s.reservationId) activeStayResIds.add(String(s.reservationId));
        if (s.roomId) activeStayRoomKeys.add(String(s.roomId));
        if (s.roomNumber) activeStayRoomKeys.add(String(s.roomNumber));
      }
    }
  }

  // 1. Overlay newer bookingDb room statuses
  if (Array.isArray(baseData.rooms) && bookingDb.lastUpdatedAt > stateUpdatedAt) {
    const byId = new Map(bookingDb.rooms.map((r) => [r.id, r.status]));
    const byNum = new Map(bookingDb.rooms.map((r) => [r.roomNumber, r.status]));
    let roomsChanged = false;
    const mergedRooms = (baseData.rooms as Array<Record<string, unknown>>).map((room) => {
      const dbStatus =
        byId.get(String(room.id || '')) ?? byNum.get(String(room.roomNumber || ''));
      if (!dbStatus) return room;
      const mappedOcc = mapDbStatusToOccupancy(dbStatus);
      // Do not regress an actively occupied room back to RESERVED
      const hasActiveStay =
        activeStayRoomKeys.has(String(room.id || '')) ||
        activeStayRoomKeys.has(String(room.roomNumber || ''));
      if (hasActiveStay && room.occupancyStatus === 'OCCUPIED' && mappedOcc === 'RESERVED') {
        return room;
      }
      if (room.occupancyStatus !== mappedOcc) {
        roomsChanged = true;
        return { ...room, occupancyStatus: mappedOcc };
      }
      return room;
    });
    if (roomsChanged) {
      baseData.rooms = mergedRooms;
      changed = true;
      nextUpdatedAt = Math.max(nextUpdatedAt, bookingDb.lastUpdatedAt);
    }
  }

  // 2. Always ensure every booking in bookingDb.bookings (hotel_bookings) exists in hotel_state.reservations
  //    and sync status/dates whenever bookingDb was updated more recently (e.g. accept/reject/cancel/modify/checkout),
  //    without ever regressing checked_in/checked_out back to confirmed or wiping staff payment tags.
  if (bookingDb.bookings.length > 0) {
    const existingList: Array<Record<string, unknown>> = Array.isArray(baseData.reservations)
      ? [...(baseData.reservations as Array<Record<string, unknown>>)]
      : [];

    const idxByRef = new Map<string, number>();
    const idxById = new Map<string, number>();
    existingList.forEach((r, idx) => {
      const ref = String(r.reference || '').trim().toUpperCase();
      const id = String(r.id || '').trim();
      if (ref) idxByRef.set(ref, idx);
      if (id) idxById.set(id, idx);
    });

    const bookingDbIsNewer = bookingDb.lastUpdatedAt > stateUpdatedAt;
    let resChanged = false;

    for (const b of bookingDb.bookings) {
      const refKey = String(b.reference || '').trim().toUpperCase();
      const existingIdx = idxByRef.get(refKey) ?? idxById.get(b.id);
      const mapped = dbBookingToReservation(b);

      if (existingIdx === undefined) {
        existingList.push(mapped);
        idxByRef.set(refKey, existingList.length - 1);
        idxById.set(b.id, existingList.length - 1);
        resChanged = true;
      } else if (bookingDbIsNewer) {
        const current = existingList[existingIdx];
        const currentStatus = String(current.status || 'pending');
        const mappedStatus = String(mapped.status || 'pending');
        const currentRank = RESERVATION_STATUS_RANK[currentStatus] || 0;
        const mappedRank = RESERVATION_STATUS_RANK[mappedStatus] || 0;

        // Allow forward lifecycle transitions and explicit cancellations; never regress checked_in/checked_out
        let nextStatus = currentStatus;
        if (mappedStatus === 'cancelled' || mappedRank >= currentRank) {
          nextStatus = mappedStatus;
        }
        if (
          activeStayResIds.has(String(current.id || '')) &&
          currentStatus === 'checked_in' &&
          mappedStatus === 'confirmed'
        ) {
          nextStatus = 'checked_in';
        }

        const nextPayment =
          nextStatus === 'cancelled'
            ? 'refunded'
            : nextStatus === 'checked_out'
            ? 'paid'
            : b.paymentStatus || current.paymentStatus || mapped.paymentStatus;
        const nextDeposit =
          typeof b.depositPaid === 'number'
            ? b.depositPaid
            : typeof current.depositPaid === 'number'
            ? current.depositPaid
            : mapped.depositPaid;
        const nextMethod = b.paymentMethod || current.paymentMethod || mapped.paymentMethod;
        const nextTag =
          (typeof b.paymentTag === 'string' && b.paymentTag.trim()) ||
          (typeof current.paymentTag === 'string' ? current.paymentTag : '');

        if (
          current.status !== nextStatus ||
          current.checkInDate !== mapped.checkInDate ||
          current.checkOutDate !== mapped.checkOutDate ||
          current.totalAmount !== mapped.totalAmount ||
          current.paymentStatus !== nextPayment ||
          current.depositPaid !== nextDeposit ||
          current.paymentMethod !== nextMethod ||
          (current.paymentTag || '') !== nextTag
        ) {
          existingList[existingIdx] = {
            ...current,
            status: nextStatus,
            checkInDate: mapped.checkInDate,
            checkOutDate: mapped.checkOutDate,
            totalAmount: mapped.totalAmount,
            paymentStatus: nextPayment,
            depositPaid: nextDeposit,
            paymentMethod: nextMethod,
            paymentTag: nextTag || undefined,
          };
          resChanged = true;
        }
      }
    }

    if (resChanged) {
      existingList.sort((a, b) => {
        const ta = new Date(String(a.createdAt || 0)).getTime() || 0;
        const tb = new Date(String(b.createdAt || 0)).getTime() || 0;
        return tb - ta;
      });
      baseData.reservations = existingList;
      changed = true;
      nextUpdatedAt = Math.max(nextUpdatedAt, bookingDb.lastUpdatedAt, Date.now());
    }
  }

  return { data: baseData, updatedAt: nextUpdatedAt, changed };
}

interface AutoCheckoutRecord {
  stayId?: string;
  reservationId?: string;
  reference?: string;
  guestName: string;
  guestEmail?: string;
  roomId?: string;
  roomNumber?: string;
  roomCategory?: string;
  checkIn?: string;
  checkOut: string;
  checkOutTime: string;
}

/**
 * Automatically checks out any active stays or checked-in reservations whose scheduled
 * checkout date & time (default 12:00 PM Africa/Lagos WAT) has passed.
 * Runs server-side on GET /api/hotel-state so rooms free up on time even if no desk tab is open.
 */
function applyAutomaticTimeCheckouts(
  data: Record<string, unknown>,
  nowMs: number = Date.now()
): { data: Record<string, unknown>; changed: boolean; autoCheckedOut: AutoCheckoutRecord[] } {
  const stays = Array.isArray(data.activeStays)
    ? [...(data.activeStays as Array<Record<string, unknown>>)]
    : [];
  const reservations = Array.isArray(data.reservations)
    ? [...(data.reservations as Array<Record<string, unknown>>)]
    : [];
  const rooms = Array.isArray(data.rooms)
    ? [...(data.rooms as Array<Record<string, unknown>>)]
    : [];

  const dueStayIds = new Set<string>();
  const dueResIds = new Set<string>();
  const autoCheckedOut: AutoCheckoutRecord[] = [];
  const resById = new Map<string, Record<string, unknown>>();
  for (const r of reservations) {
    if (r?.id) resById.set(String(r.id), r);
  }

  for (const st of stays) {
    if (
      isStayDueForAutoCheckout(
        {
          status: String(st.status || ''),
          expectedCheckOutDate: String(st.expectedCheckOutDate || ''),
          expectedCheckOutTime: st.expectedCheckOutTime
            ? String(st.expectedCheckOutTime)
            : DEFAULT_CHECKOUT_TIME,
          checkInTime: st.checkInTime ? String(st.checkInTime) : undefined,
        },
        nowMs
      )
    ) {
      const stayId = String(st.id || '');
      const resId = String(st.reservationId || '');
      dueStayIds.add(stayId);
      if (resId) dueResIds.add(resId);
      const linked = resId ? resById.get(resId) : undefined;
      autoCheckedOut.push({
        stayId,
        reservationId: resId || undefined,
        reference: linked?.reference ? String(linked.reference) : undefined,
        guestName: String(linked?.guestName || st.guestName || 'Guest'),
        guestEmail: linked?.guestEmail ? String(linked.guestEmail) : undefined,
        roomId: String(st.roomId || linked?.roomId || ''),
        roomNumber: String(st.roomNumber || linked?.roomNumber || ''),
        roomCategory: linked?.roomCategory ? String(linked.roomCategory) : undefined,
        checkIn: linked?.checkInDate ? String(linked.checkInDate) : undefined,
        checkOut: String(st.expectedCheckOutDate || ''),
        checkOutTime: st.expectedCheckOutTime
          ? String(st.expectedCheckOutTime)
          : DEFAULT_CHECKOUT_TIME,
      });
    }
  }

  // Also check any checked_in reservation that doesn't have an activeStay row
  const activeStayResIds = new Set(
    stays
      .filter((s) => s.status === 'active' && s.reservationId)
      .map((s) => String(s.reservationId))
  );
  for (const r of reservations) {
    const id = String(r.id || '');
    if (r.status !== 'checked_in' || dueResIds.has(id) || activeStayResIds.has(id)) continue;
    const checkOutDate = String(r.checkOutDate || '');
    const checkOutTime = r.expectedCheckOutTime
      ? String(r.expectedCheckOutTime)
      : DEFAULT_CHECKOUT_TIME;
    const deadlineMs = getCheckoutDeadlineMs(checkOutDate, checkOutTime);
    const createdMs = r.createdAt ? new Date(String(r.createdAt)).getTime() : 0;
    if (Number.isFinite(createdMs) && createdMs >= deadlineMs) continue;
    if (nowMs >= deadlineMs) {
      dueResIds.add(id);
      autoCheckedOut.push({
        reservationId: id,
        reference: r.reference ? String(r.reference) : undefined,
        guestName: String(r.guestName || 'Guest'),
        guestEmail: r.guestEmail ? String(r.guestEmail) : undefined,
        roomId: r.roomId ? String(r.roomId) : undefined,
        roomNumber: r.roomNumber ? String(r.roomNumber) : undefined,
        roomCategory: r.roomCategory ? String(r.roomCategory) : undefined,
        checkIn: r.checkInDate ? String(r.checkInDate) : undefined,
        checkOut: checkOutDate,
        checkOutTime,
      });
    }
  }

  if (autoCheckedOut.length === 0) {
    return { data, changed: false, autoCheckedOut: [] };
  }

  const nowIso = new Date(nowMs).toISOString();

  // Keep any room OCCUPIED if another still-active stay occupies it
  const stillOccupiedRoomIds = new Set<string>();
  const stillOccupiedRoomNums = new Set<string>();
  for (const st of stays) {
    if (st.status === 'active' && !dueStayIds.has(String(st.id || ''))) {
      if (st.roomId) stillOccupiedRoomIds.add(String(st.roomId));
      if (st.roomNumber) stillOccupiedRoomNums.add(String(st.roomNumber));
    }
  }

  const freedRoomIds = new Set<string>();
  const freedRoomNums = new Set<string>();
  for (const item of autoCheckedOut) {
    if (
      item.roomId &&
      !stillOccupiedRoomIds.has(item.roomId) &&
      (!item.roomNumber || !stillOccupiedRoomNums.has(item.roomNumber))
    ) {
      freedRoomIds.add(item.roomId);
    }
    if (
      item.roomNumber &&
      !stillOccupiedRoomNums.has(item.roomNumber) &&
      (!item.roomId || !stillOccupiedRoomIds.has(item.roomId))
    ) {
      freedRoomNums.add(item.roomNumber);
    }
  }

  const nextStays = stays.map((st) =>
    dueStayIds.has(String(st.id || ''))
      ? {
          ...st,
          status: 'completed',
          accessCodeStatus: 'EXPIRED',
          checkOutTime: nowIso,
          autoCheckedOut: true,
        }
      : st
  );

  const nextReservations = reservations.map((r) => {
    if (!dueResIds.has(String(r.id || ''))) return r;
    const fullyPaid = (Number(r.depositPaid) || 0) >= (Number(r.totalAmount) || 0);
    return {
      ...r,
      status: 'checked_out',
      autoCheckedOut: true,
      paymentStatus: fullyPaid ? 'paid' : r.paymentStatus,
    };
  });

  const nextRooms = rooms.map((rm) => {
    const rmId = String(rm.id || '');
    const rmNum = String(rm.roomNumber || '');
    if (freedRoomIds.has(rmId) || freedRoomNums.has(rmNum)) {
      return {
        ...rm,
        occupancyStatus: 'AVAILABLE',
        housekeepingStatus: 'DIRTY',
      };
    }
    return rm;
  });

  return {
    data: {
      ...data,
      activeStays: nextStays,
      reservations: nextReservations,
      rooms: nextRooms,
    },
    changed: true,
    autoCheckedOut,
  };
}

/**
 * Reconciles physical room occupancy flags with active stays & reservations so
 * rooms with an active check-in are always OCCUPIED and stale RESERVED flags
 * with no pending/confirmed bookings are released back to AVAILABLE.
 * Manual OCCUPIED and OUT_OF_SERVICE overrides set by staff on the floor grid are preserved.
 */
function reconcileRoomOccupancyWithStays(
  data: Record<string, unknown>
): { data: Record<string, unknown>; changed: boolean } {
  const rooms = Array.isArray(data.rooms)
    ? (data.rooms as Array<Record<string, unknown>>)
    : null;
  if (!rooms || rooms.length === 0) return { data, changed: false };

  const stays = Array.isArray(data.activeStays)
    ? (data.activeStays as Array<Record<string, unknown>>)
    : [];
  const reservations = Array.isArray(data.reservations)
    ? (data.reservations as Array<Record<string, unknown>>)
    : [];

  const checkedInRoomIds = new Set<string>();
  const checkedInRoomNums = new Set<string>();
  for (const st of stays) {
    if (st?.status === 'active') {
      if (st.roomId) checkedInRoomIds.add(String(st.roomId));
      if (st.roomNumber) checkedInRoomNums.add(String(st.roomNumber).toLowerCase());
    }
  }
  for (const r of reservations) {
    if (r?.status === 'checked_in') {
      if (r.roomId) checkedInRoomIds.add(String(r.roomId));
      if (r.roomNumber) checkedInRoomNums.add(String(r.roomNumber).toLowerCase());
    }
  }

  const reservedRoomIds = new Set<string>();
  const reservedRoomNums = new Set<string>();
  for (const r of reservations) {
    if (r?.status === 'pending' || r?.status === 'confirmed') {
      if (r.roomId) reservedRoomIds.add(String(r.roomId));
      if (r.roomNumber) reservedRoomNums.add(String(r.roomNumber).toLowerCase());
    }
  }

  let changed = false;
  const reconciledRooms = rooms.map((rm) => {
    const id = String(rm.id || '');
    const numKey = String(rm.roomNumber || '').toLowerCase();
    const occ = String(rm.occupancyStatus || 'AVAILABLE');
    if (occ === 'OUT_OF_SERVICE') return rm;

    const hasActiveCheckIn = checkedInRoomIds.has(id) || checkedInRoomNums.has(numKey);
    const hasPendingOrConfirmed = reservedRoomIds.has(id) || reservedRoomNums.has(numKey);

    if (hasActiveCheckIn && occ !== 'OCCUPIED') {
      changed = true;
      return { ...rm, occupancyStatus: 'OCCUPIED' };
    }
    if (!hasActiveCheckIn && occ === 'RESERVED' && !hasPendingOrConfirmed) {
      changed = true;
      return { ...rm, occupancyStatus: 'AVAILABLE' };
    }
    return rm;
  });

  if (!changed) return { data, changed: false };
  return { data: { ...data, rooms: reconciledRooms }, changed: true };
}

async function finalizeAutoCheckoutsSideEffects(
  records: AutoCheckoutRecord[],
  updatedRooms: unknown,
  updatedReservations: unknown
): Promise<void> {
  if (records.length === 0) return;
  try {
    await mirrorRoomStatusesToBookingDb(updatedRooms, updatedReservations);
  } catch (err) {
    console.error('[auto-checkout] mirrorRoomStatusesToBookingDb failed:', err);
  }

  const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

  for (const rec of records) {
    const timeLabel = formatCheckoutTime12h(rec.checkOutTime);
    if (!isTestEnv) {
      await appendStaffLog({
        actorUsername: 'system',
        actorName: 'Automatic Checkout',
        portal: 'room_staff',
        category: 'booking',
        action: `Auto Check-Out (${timeLabel})`,
        details: `Automatically checked out ${rec.guestName} from Room ${rec.roomNumber || '—'}${rec.reference ? ` (${rec.reference})` : ''} after ${rec.checkOut} ${timeLabel}. Room released for housekeeping.`,
        targetRef: rec.reference || (rec.roomNumber ? `Room ${rec.roomNumber}` : undefined),
      }).catch(() => {});
    }

    // One-time post-stay appreciation email if guest provided a valid email
    const emailTo = (rec.guestEmail || '').trim().toLowerCase();
    if (!VALID_EMAIL_RE.test(emailTo)) continue;

    const dedupKey = (rec.reference || rec.stayId || rec.reservationId || emailTo).trim();
    const matchedBooking = bookingDb.bookings.find(
      (b) =>
        (rec.reservationId && b.id === rec.reservationId) ||
        (rec.reference && b.reference.toUpperCase() === rec.reference.toUpperCase())
    );
    const alreadySent =
      Boolean(matchedBooking?.appreciationEmailSentAt) ||
      bookingDb.auditLogs.some(
        (log) => log.action === 'CHECKOUT_APPRECIATION_EMAIL_SENT' && log.entity === dedupKey
      );

    if (!alreadySent) {
      try {
        const roomLabel = rec.roomCategory
          ? rec.roomNumber
            ? `${rec.roomCategory} (Room ${rec.roomNumber})`
            : rec.roomCategory
          : rec.roomNumber
          ? `Room ${rec.roomNumber}`
          : undefined;

        await emailProvider.send(
          buildCheckoutAppreciationEmail({
            to: emailTo,
            guestName: rec.guestName || 'Valued Guest',
            reference: rec.reference,
            roomLabel,
            checkIn: rec.checkIn,
            checkOut: rec.checkOut,
            bookAgainUrl: 'https://www.paramountplaceng.com/booking',
          })
        );
        if (matchedBooking) {
          matchedBooking.appreciationEmailSentAt = new Date().toISOString();
        }
        bookingDb.logAudit('system', 'CHECKOUT_APPRECIATION_EMAIL_SENT', dedupKey);
      } catch {
        // Never block GET /api/hotel-state if email fails
      }
    }
  }
}

async function mirrorRoomStatusesToBookingDb(
  roomsPayload: unknown,
  reservationsPayload?: unknown
): Promise<void> {
  if (!Array.isArray(roomsPayload) && !Array.isArray(reservationsPayload)) {
    return;
  }

  await bookingDb.withBookingLock(async () => {
    if (Array.isArray(roomsPayload)) {
      for (const item of roomsPayload as Array<{
        id?: string;
        roomNumber?: string;
        occupancyStatus?: string;
      }>) {
        const nextStatus = mapOccupancyToDbStatus(item.occupancyStatus);
        if (!nextStatus) continue;
        const target = bookingDb.rooms.find(
          (r) =>
            (item.id && r.id === item.id) ||
            (item.roomNumber && r.roomNumber === item.roomNumber)
        );
        if (target && target.status !== nextStatus) {
          target.status = nextStatus;
        }
      }
    }

    if (Array.isArray(reservationsPayload)) {
      const validDbStatuses = new Set<DbBookingStatus>([
        'pending',
        'confirmed',
        'pre_checked_in',
        'checked_in',
        'checked_out',
        'cancelled',
      ]);
      for (const item of reservationsPayload as Array<{
        id?: string;
        reference?: string;
        status?: string;
        depositPaid?: number;
        paymentStatus?: string;
        paymentMethod?: string;
        paymentTag?: string;
        roomId?: string;
        roomNumber?: string;
        checkInDate?: string;
        checkOutDate?: string;
      }>) {
        if (!item.status || !validDbStatuses.has(item.status as DbBookingStatus)) continue;
        const refUpper = String(item.reference || '').trim().toUpperCase();
        const target = bookingDb.bookings.find(
          (b) =>
            (item.id && b.id === item.id) ||
            (refUpper && b.reference.toUpperCase() === refUpper)
        );
        if (target) {
          if (target.status !== item.status) {
            target.status = item.status as DbBookingStatus;
          }
          if (item.roomId && target.roomId !== item.roomId) {
            target.roomId = item.roomId;
          }
          if (item.roomNumber && target.roomNumber !== item.roomNumber) {
            target.roomNumber = item.roomNumber;
          }
          if (item.checkInDate && target.checkIn !== item.checkInDate) {
            target.checkIn = item.checkInDate;
          }
          if (item.checkOutDate && target.checkOut !== item.checkOutDate) {
            target.checkOut = item.checkOutDate;
          }
          if (typeof item.depositPaid === 'number' && target.depositPaid !== item.depositPaid) {
            target.depositPaid = item.depositPaid;
          }
          if (typeof item.paymentStatus === 'string' && target.paymentStatus !== item.paymentStatus) {
            target.paymentStatus = item.paymentStatus;
          }
          if (typeof item.paymentMethod === 'string' && target.paymentMethod !== item.paymentMethod) {
            target.paymentMethod = item.paymentMethod;
          }
          if (typeof item.paymentTag === 'string' && target.paymentTag !== item.paymentTag) {
            target.paymentTag = item.paymentTag;
          }
        }
      }
    }
  });
}

const DATA_DIR = path.join(process.cwd(), 'data');
const STATE_FILE_PATH = path.join(DATA_DIR, 'hotel-operations.json');
const COLLECTION_NAME = 'hotel_state';
const DOC_ID = 'main';

interface PersistedHotelPayload {
  updatedAt: number;
  data: Record<string, unknown> | null;
}

interface HotelStateDoc {
  _id: string;
  updatedAt: number;
  data: Record<string, unknown> | null;
}

// Local fallback when MONGODB_URI is not set yet
let memoryState: PersistedHotelPayload = {
  updatedAt: 0,
  data: null,
};

function readLocalState(): PersistedHotelPayload {
  try {
    if (fs.existsSync(STATE_FILE_PATH)) {
      const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as PersistedHotelPayload;
      if (parsed && typeof parsed.updatedAt === 'number') {
        memoryState = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to in-memory copy
  }
  return memoryState;
}

function writeLocalState(nextState: PersistedHotelPayload): void {
  memoryState = nextState;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STATE_FILE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmpPath, STATE_FILE_PATH);
  } catch {
    // Read-only filesystem fallback: memoryState still holds latest state
  }
}

function filterPublicRoomsOnly(
  data: Record<string, unknown> | null
): Record<string, unknown> {
  // Unauthenticated guests only receive room catalog & occupancy availability (zero PII or internal data)
  const rooms = Array.isArray(data?.rooms) ? data.rooms : initialRooms;
  return { rooms };
}

export async function GET(request: Request) {
  await bookingDb.ensureLoaded(true);
  const staffActor = await getVerifiedPortalActor(request);

  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      if (db) {
        const doc = await db
          .collection<HotelStateDoc>(COLLECTION_NAME)
          .findOne({ _id: DOC_ID });
        const sanitized = sanitizeHotelStateData(doc?.data ?? null);
        let stateUpdatedAt = doc?.updatedAt ?? 0;
        const merged = mergeBookingDbIntoHotelState(sanitized.data, stateUpdatedAt);
        const autoOut = applyAutomaticTimeCheckouts(merged.data);
        const reconciled = reconcileRoomOccupancyWithStays(autoOut.data);
        const finalData = reconciled.data;

        if (autoOut.changed) {
          await finalizeAutoCheckoutsSideEffects(
            autoOut.autoCheckedOut,
            finalData.rooms,
            finalData.reservations
          );
        } else if (reconciled.changed) {
          await mirrorRoomStatusesToBookingDb(finalData.rooms, finalData.reservations);
        }

        // Permanently persist sanitized cleanup, newly synced bookings, reconciled rooms, OR automatic 12pm checkouts
        if ((sanitized.changed || merged.changed || autoOut.changed || reconciled.changed) && finalData) {
          stateUpdatedAt = Math.max(
            merged.updatedAt || 0,
            Date.now(),
            bookingDb.lastUpdatedAt + 1
          );
          await db
            .collection<HotelStateDoc>(COLLECTION_NAME)
            .updateOne(
              { _id: DOC_ID },
              { $set: { updatedAt: stateUpdatedAt, data: finalData } },
              { upsert: true }
            );
        }

        return NextResponse.json(
          {
            updatedAt: Math.max(stateUpdatedAt, merged.updatedAt),
            authenticated: Boolean(staffActor),
            data: staffActor ? finalData : filterPublicRoomsOnly(finalData),
            storage: 'mongodb',
          },
          { headers: { 'Cache-Control': 'no-store, max-age=0' } }
        );
      }
    } catch (err) {
      console.error('[hotel-state GET] MongoDB error, falling back to local:', err);
    }
  }

  const current = readLocalState();
  const sanitized = sanitizeHotelStateData(current.data);
  let stateUpdatedAt = current.updatedAt;
  const merged = mergeBookingDbIntoHotelState(sanitized.data, stateUpdatedAt);
  const autoOut = applyAutomaticTimeCheckouts(merged.data);
  const reconciled = reconcileRoomOccupancyWithStays(autoOut.data);
  const finalData = reconciled.data;

  if (autoOut.changed) {
    await finalizeAutoCheckoutsSideEffects(
      autoOut.autoCheckedOut,
      finalData.rooms,
      finalData.reservations
    );
  } else if (reconciled.changed) {
    await mirrorRoomStatusesToBookingDb(finalData.rooms, finalData.reservations);
  }

  if ((sanitized.changed || merged.changed || autoOut.changed || reconciled.changed) && finalData) {
    stateUpdatedAt = Math.max(
      merged.updatedAt || 0,
      Date.now(),
      bookingDb.lastUpdatedAt + 1
    );
    writeLocalState({ updatedAt: stateUpdatedAt, data: finalData });
  }
  return NextResponse.json(
    {
      updatedAt: Math.max(stateUpdatedAt, merged.updatedAt),
      authenticated: Boolean(staffActor),
      data: staffActor ? finalData : filterPublicRoomsOnly(finalData),
      storage: 'local',
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(request: Request) {
  const guard = await requirePortalSession(request, [
    'admin',
    'room_staff',
    'stock_staff',
  ]);
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as { data?: Record<string, unknown> };
    if (!body || !body.data || typeof body.data !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    // Mirror room/reservation mutations into bookingDb FIRST so hotel_state.updatedAt
    // is strictly newer than bookingDb.lastUpdatedAt and cannot be regressed on next GET.
    await mirrorRoomStatusesToBookingDb(body.data.rooms, body.data.reservations);
    const updatedAt = Math.max(Date.now(), bookingDb.lastUpdatedAt + 1);

    if (isMongoConfigured()) {
      try {
        const db = await getMongoDb();
        if (db) {
          const collection = db.collection<HotelStateDoc>(COLLECTION_NAME);
          const existing = await collection.findOne({ _id: DOC_ID });
          const mergedData: Record<string, unknown> = {
            ...(existing?.data || {}),
            ...body.data,
          };

          await collection.updateOne(
            { _id: DOC_ID },
            { $set: { updatedAt, data: mergedData } },
            { upsert: true }
          );

          return NextResponse.json({
            ok: true,
            updatedAt,
            storage: 'mongodb',
          });
        }
      } catch (err) {
        console.error('[hotel-state POST] MongoDB error, falling back to local:', err);
      }
    }

    const current = readLocalState();
    const mergedData: Record<string, unknown> = {
      ...(current.data || {}),
      ...body.data,
    };

    writeLocalState({ updatedAt, data: mergedData });

    return NextResponse.json({
      ok: true,
      updatedAt,
      storage: 'local',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to save hotel state' }, { status: 500 });
  }
}
