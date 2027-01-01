/**
 * Reservations & Stays Lifecycle Slice
 */

import type { StateCreator } from 'zustand';
import type {
  HotelState,
  Reservation,
  Stay,
  PaymentMethod,
  PaymentStatus,
  GuestFolio,
  LedgerTransaction,
  ActiveStayUpdatePayload,
} from '../types';
import { initialReservations, initialStays, initialFolios } from '../seedData';
import { generateUniqueAccessCode } from '@/lib/accessCode';
import { calculateFolioSummary } from '@/lib/ledgerCalculations';
import { logStaffActivity } from '@/lib/logStaffActivity';
import {
  DEFAULT_CHECKOUT_TIME,
  calculateNights,
  formatCheckoutTime12h,
  getNextDayDateString,
  isStayDueForAutoCheckout,
  normalizeCheckoutTime,
} from '@/lib/dateUtils';

export interface ReservationsSlice {
  reservations: Reservation[];
  activeStays: Stay[];
  createReservation: (data: Omit<Reservation, 'id' | 'createdAt'>) => Reservation;
  acceptReservation: (reservationId: string) => void;
  declineReservation: (reservationId: string) => void;
  checkInGuest: (reservationId: string, assignedRoomId: string) => { stay: Stay; accessCode: string };
  updateActiveStay: (stayId: string, updates: ActiveStayUpdatePayload) => { stay: Stay; reservation?: Reservation };
  undoCheckIn: (stayId: string, mode: 'revert_confirmed' | 'cancel_booking') => void;
  runAutoCheckoutOverdueStays: (nowMs?: number) => Array<{ stayId: string; guestName: string; roomNumber: string }>;
  checkOutGuest: (stayId: string, finalPaymentMethod: PaymentMethod) => { folio: GuestFolio; receiptId: string };
}

export const createReservationsSlice: StateCreator<HotelState, [], [], ReservationsSlice> = (set, get) => ({
  reservations: initialReservations,
  activeStays: initialStays,

  createReservation: (data: Omit<Reservation, 'id' | 'createdAt'>) => {
    const id = `res-${Date.now()}`;
    const newReservation: Reservation = {
      ...data,
      id,
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      reservations: [newReservation, ...state.reservations],
      rooms: state.rooms.map((room) =>
        room.id === newReservation.roomId || room.roomNumber === newReservation.roomNumber
          ? { ...room, occupancyStatus: 'RESERVED' }
          : room
      ),
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'RESERVATION_CREATED',
      department: 'front_desk',
      details: `New reservation ${newReservation.reference} for ${newReservation.guestName} (${newReservation.roomCategory})`,
      targetId: id,
    });

    get().addNotification({
      type: 'booking',
      title: newReservation.status === 'pending' ? 'New Reservation Awaiting Acceptance' : 'New Reservation Confirmed',
      message: `Reservation ${newReservation.reference} created for ${newReservation.guestName}.`,
      priority: newReservation.status === 'pending' ? 'high' : 'medium',
    });

    return newReservation;
  },

  acceptReservation: (reservationId: string) => {
    const res = get().reservations.find((r) => r.id === reservationId);
    if (!res) return;

    set((state) => ({
      reservations: state.reservations.map((r) =>
        r.id === reservationId ? { ...r, status: 'confirmed' } : r
      ),
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'RESERVATION_ACCEPTED',
      department: 'front_desk',
      details: `Accepted reservation ${res.reference} for ${res.guestName} (Room ${res.roomNumber})`,
      targetId: reservationId,
    });

    get().addNotification({
      type: 'booking',
      title: 'Reservation Accepted',
      message: `Room staff accepted ${res.reference} (${res.guestName}, Room ${res.roomNumber}).`,
      priority: 'medium',
    });
  },

  declineReservation: (reservationId: string) => {
    const res = get().reservations.find((r) => r.id === reservationId);
    if (!res) return;

    set((state) => ({
      reservations: state.reservations.map((r) =>
        r.id === reservationId ? { ...r, status: 'cancelled' } : r
      ),
      rooms: state.rooms.map((room) =>
        (room.id === res.roomId || room.roomNumber === res.roomNumber) &&
        room.occupancyStatus === 'RESERVED'
          ? { ...room, occupancyStatus: 'AVAILABLE' }
          : room
      ),
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'RESERVATION_DECLINED',
      department: 'front_desk',
      details: `Declined reservation ${res.reference} for ${res.guestName} (Room ${res.roomNumber})`,
      targetId: reservationId,
    });
  },

  checkInGuest: (reservationId: string, assignedRoomId: string) => {
    const state = get();
    const reservation = state.reservations.find((r) => r.id === reservationId || r.reference === reservationId);
    if (!reservation) {
      throw new Error(`Reservation not found: ${reservationId}`);
    }

    const room = state.rooms.find((r) => r.id === assignedRoomId || r.roomNumber === assignedRoomId);
    const resolvedRoomId = room ? room.id : assignedRoomId;
    const resolvedRoomNumber = room ? room.roomNumber : assignedRoomId;

    // Generate unique 6-character alternating access code LNLNLN
    const accessCode = generateUniqueAccessCode(state.activeStays);
    const stayId = `stay-${Date.now()}`;
    const folioId = `folio-${stayId}`;
    const nowIso = new Date().toISOString();

    // Guard against date setback: checkOutDate must be strictly after checkInDate
    const safeCheckInDate = reservation.checkInDate;
    const safeCheckOutDate =
      reservation.checkOutDate && reservation.checkOutDate > safeCheckInDate
        ? reservation.checkOutDate
        : getNextDayDateString(safeCheckInDate);
    const safeCheckOutTime = normalizeCheckoutTime(reservation.expectedCheckOutTime);

    const newStay: Stay = {
      id: stayId,
      reservationId: reservation.id,
      guestId: reservation.guestId,
      guestName: reservation.guestName,
      roomId: resolvedRoomId,
      roomNumber: resolvedRoomNumber,
      checkInTime: nowIso,
      expectedCheckOutDate: safeCheckOutDate,
      expectedCheckOutTime: safeCheckOutTime,
      status: 'active',
      accessCode,
      accessCodeStatus: 'ACTIVE',
      folioId,
    };

    // Calculate nights safely (zero timezone setback, zero tax)
    const nights = calculateNights(safeCheckInDate, safeCheckOutDate);
    const roomRate = room?.nightlyRate || Math.round(reservation.totalAmount / nights);
    const totalRoomCharge = roomRate * nights;

    // Create Initial Folio for this Stay
    const initialTransactions: LedgerTransaction[] = [
      {
        id: `tx-acc-${Date.now()}`,
        stayId,
        folioId,
        timestamp: nowIso,
        department: 'accommodation',
        description: `Accommodation Room ${resolvedRoomNumber} (${nights} Night${nights > 1 ? 's' : ''} @ ₦${roomRate.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/night)`,
        amount: totalRoomCharge,
        transactionType: 'charge',
        paymentStatus: 'charged_to_room',
      },
    ];

    if (reservation.depositPaid > 0) {
      const tagSuffix = reservation.paymentTag?.trim()
        ? ` — ${reservation.paymentTag.trim()}`
        : '';
      initialTransactions.push({
        id: `tx-dep-${Date.now() + 2}`,
        stayId,
        folioId,
        timestamp: nowIso,
        department: 'front_desk',
        description: `Customer Payment Credited${tagSuffix}`,
        amount: reservation.depositPaid,
        transactionType: 'payment',
        paymentMethod: reservation.paymentMethod || 'bank_transfer',
        paymentStatus: 'paid',
        referenceId: reservation.reference,
      });
    }

    const newFolio: GuestFolio = {
      id: folioId,
      stayId,
      guestId: reservation.guestId,
      guestName: reservation.guestName,
      roomNumber: resolvedRoomNumber,
      createdAt: nowIso,
      status: 'open',
      transactions: initialTransactions,
    };

    // Close any superseded active stay already sitting on this exact room so one physical room
    // never holds two stacked active check-ins at the same time
    const supersededStayIds = new Set<string>();
    const supersededResIds = new Set<string>();
    for (const existingStay of state.activeStays) {
      if (
        existingStay.status === 'active' &&
        existingStay.reservationId !== reservation.id &&
        (existingStay.roomId === resolvedRoomId || existingStay.roomNumber === resolvedRoomNumber)
      ) {
        supersededStayIds.add(existingStay.id);
        if (existingStay.reservationId) {
          supersededResIds.add(existingStay.reservationId);
        }
      }
    }

    // Update state
    set((s) => ({
      reservations: s.reservations.map((r) => {
        if (r.id === reservation.id) {
          return {
            ...r,
            status: 'checked_in',
            roomId: resolvedRoomId,
            roomNumber: resolvedRoomNumber,
            checkOutDate: safeCheckOutDate,
            expectedCheckOutTime: safeCheckOutTime,
            totalAmount: totalRoomCharge,
            accessCode,
          };
        }
        if (supersededResIds.has(r.id) && r.status === 'checked_in') {
          return { ...r, status: 'checked_out' };
        }
        return r;
      }),
      activeStays: [
        newStay,
        ...s.activeStays.map((st) =>
          supersededStayIds.has(st.id)
            ? {
                ...st,
                status: 'completed' as const,
                accessCodeStatus: 'EXPIRED' as const,
                checkOutTime: nowIso,
              }
            : st
        ),
      ],
      rooms: s.rooms.map((rm) =>
        rm.id === resolvedRoomId
          ? { ...rm, occupancyStatus: 'OCCUPIED' }
          : rm
      ),
      folios: {
        ...s.folios,
        [stayId]: newFolio,
      },
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'CHECKIN_COMPLETED',
      department: 'front_desk',
      details: `Checked in ${reservation.guestName} to Room ${resolvedRoomNumber}. Access code ${accessCode} issued.`,
      targetId: stayId,
    });

    get().addNotification({
      type: 'checkin',
      title: 'Guest Check-In Completed',
      message: `${reservation.guestName} checked in to Room ${resolvedRoomNumber} (Code: ${accessCode}).`,
      priority: 'high',
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'booking',
      action: 'Checked In Guest',
      details: `Checked in ${reservation.guestName} to Room ${resolvedRoomNumber} (${reservation.reference}). Stay passkey: ${accessCode}.`,
      targetRef: `Room ${resolvedRoomNumber}`,
    });

    return { stay: newStay, accessCode };
  },

  updateActiveStay: (stayId: string, updates: ActiveStayUpdatePayload) => {
    const state = get();
    const stay = state.activeStays.find((s) => s.id === stayId);
    if (!stay) {
      throw new Error(`Active stay not found: ${stayId}`);
    }

    const linkedRes = state.reservations.find((r) => r.id === stay.reservationId);
    const currentRoom = state.rooms.find((r) => r.id === stay.roomId || r.roomNumber === stay.roomNumber);
    const targetRoom = updates.roomId
      ? state.rooms.find((r) => r.id === updates.roomId || r.roomNumber === updates.roomId) || currentRoom
      : currentRoom;

    const prevRoomId = stay.roomId;
    const nextRoomId = targetRoom ? targetRoom.id : stay.roomId;
    const nextRoomNumber = targetRoom ? targetRoom.roomNumber : stay.roomNumber;
    const nextRoomCategory = targetRoom ? targetRoom.category : linkedRes?.roomCategory || 'Classic';
    const roomChanged = nextRoomId !== prevRoomId;

    const nextGuestName = updates.guestName?.trim() || stay.guestName;
    const nextGuestEmail =
      updates.guestEmail !== undefined ? updates.guestEmail.trim() : linkedRes?.guestEmail || '';
    const nextGuestPhone =
      updates.guestPhone !== undefined ? updates.guestPhone.trim() : linkedRes?.guestPhone || '';
    const nextGuestsCount =
      typeof updates.numberOfGuests === 'number' && updates.numberOfGuests > 0
        ? updates.numberOfGuests
        : linkedRes?.numberOfGuests || 1;
    const nextSpecialRequests =
      updates.specialRequests !== undefined
        ? updates.specialRequests.trim()
        : linkedRes?.specialRequests;

    const prevCheckIn = linkedRes?.checkInDate || stay.checkInTime.slice(0, 10);
    const prevCheckOut = stay.expectedCheckOutDate || linkedRes?.checkOutDate || getNextDayDateString(prevCheckIn);
    const nextCheckIn = updates.checkInDate?.trim() || prevCheckIn;
    const nextCheckOut = updates.checkOutDate?.trim() || prevCheckOut;
    if (nextCheckOut <= nextCheckIn) {
      throw new Error('Check-out date must be strictly after check-in date.');
    }

    const nextCheckOutTime = normalizeCheckoutTime(
      updates.expectedCheckOutTime ?? stay.expectedCheckOutTime ?? linkedRes?.expectedCheckOutTime
    );

    const prevNights = calculateNights(prevCheckIn, prevCheckOut);
    const nextNights = calculateNights(nextCheckIn, nextCheckOut);
    const nextNightlyRate =
      targetRoom?.nightlyRate ||
      (linkedRes ? Math.round((linkedRes.totalAmount || 0) / Math.max(1, prevNights)) : 40500);
    const prevTotal = linkedRes?.totalAmount ?? nextNightlyRate * prevNights;
    const nextTotal = nextNightlyRate * nextNights;
    const roomTotalDelta = Math.round((nextTotal - prevTotal) * 100) / 100;

    const prevPaid = Number(linkedRes?.depositPaid) || 0;
    const nextPaid =
      typeof updates.depositPaid === 'number' ? Math.max(0, updates.depositPaid) : prevPaid;
    const paidDelta = Math.round((nextPaid - prevPaid) * 100) / 100;
    const nextMethod = updates.paymentMethod || linkedRes?.paymentMethod || 'bank_transfer';
    const nextTag =
      updates.paymentTag !== undefined
        ? updates.paymentTag.trim() || undefined
        : linkedRes?.paymentTag;

    let nextPaymentStatus: PaymentStatus = updates.paymentStatus || linkedRes?.paymentStatus || 'pending';
    if (!updates.paymentStatus) {
      if (nextPaid >= nextTotal && nextTotal > 0) nextPaymentStatus = 'paid';
      else if (nextPaid > 0) nextPaymentStatus = 'partially_paid';
      else nextPaymentStatus = 'pending';
    }

    const nowIso = new Date().toISOString();
    const updatedStay: Stay = {
      ...stay,
      guestName: nextGuestName,
      roomId: nextRoomId,
      roomNumber: nextRoomNumber,
      expectedCheckOutDate: nextCheckOut,
      expectedCheckOutTime: nextCheckOutTime,
    };

    const updatedReservation: Reservation | undefined = linkedRes
      ? {
          ...linkedRes,
          guestName: nextGuestName,
          guestEmail: nextGuestEmail,
          guestPhone: nextGuestPhone,
          roomId: nextRoomId,
          roomNumber: nextRoomNumber,
          roomCategory: nextRoomCategory,
          checkInDate: nextCheckIn,
          checkOutDate: nextCheckOut,
          expectedCheckOutTime: nextCheckOutTime,
          numberOfGuests: nextGuestsCount,
          totalAmount: nextTotal,
          depositPaid: nextPaid,
          paymentStatus: nextPaymentStatus,
          paymentMethod: nextMethod,
          paymentTag: nextTag,
          specialRequests: nextSpecialRequests,
        }
      : undefined;

    const existingFolio: GuestFolio = state.folios[stayId] || {
      id: stay.folioId,
      stayId,
      guestId: stay.guestId,
      guestName: nextGuestName,
      roomNumber: nextRoomNumber,
      createdAt: stay.checkInTime,
      status: 'open',
      transactions: [
        {
          id: `tx-acc-init-${Date.now()}`,
          stayId,
          folioId: stay.folioId,
          timestamp: stay.checkInTime,
          department: 'accommodation',
          description: `Accommodation Room ${stay.roomNumber} (${prevNights} Night${prevNights > 1 ? 's' : ''})`,
          amount: prevTotal,
          transactionType: 'charge',
          paymentStatus: 'charged_to_room',
        },
      ],
    };

    const nextTransactions = [...existingFolio.transactions];
    if (roomTotalDelta !== 0) {
      const reasonParts: string[] = [];
      if (nextCheckOut !== prevCheckOut || nextCheckIn !== prevCheckIn) {
        reasonParts.push(`${prevNights}n -> ${nextNights}n (${nextCheckIn} to ${nextCheckOut})`);
      }
      if (roomChanged) {
        reasonParts.push(`Moved Room ${stay.roomNumber} -> Room ${nextRoomNumber}`);
      }
      nextTransactions.push({
        id: `tx-ext-${Date.now()}`,
        stayId,
        folioId: existingFolio.id,
        timestamp: nowIso,
        department: 'accommodation',
        description:
          roomTotalDelta > 0
            ? `Stay Extension / Rate Adjustment (${reasonParts.join(' · ')})`
            : `Stay Rate Reduction (${reasonParts.join(' · ')})`,
        amount: Math.abs(roomTotalDelta),
        transactionType: roomTotalDelta > 0 ? 'charge' : 'discount',
        paymentStatus: 'charged_to_room',
        referenceId: linkedRes?.reference,
      });
    }

    if (paidDelta !== 0) {
      const tagSuffix = nextTag ? ` — ${nextTag}` : '';
      nextTransactions.push({
        id: `tx-pay-edit-${Date.now() + 1}`,
        stayId,
        folioId: existingFolio.id,
        timestamp: nowIso,
        department: 'front_desk',
        description:
          paidDelta > 0
            ? `Additional Payment Recorded (${nextMethod.replace('_', ' ')})${tagSuffix}`
            : `Payment Adjustment${tagSuffix}`,
        amount: Math.abs(paidDelta),
        transactionType: paidDelta > 0 ? 'payment' : 'refund',
        paymentMethod: nextMethod,
        paymentStatus: 'paid',
        referenceId: linkedRes?.reference,
      });
    }

    if (updates.extraCharge && updates.extraCharge.amount > 0 && updates.extraCharge.description.trim()) {
      nextTransactions.push({
        id: `tx-extra-${Date.now() + 2}`,
        stayId,
        folioId: existingFolio.id,
        timestamp: nowIso,
        department: updates.extraCharge.department || 'front_desk',
        description: updates.extraCharge.description.trim(),
        amount: updates.extraCharge.amount,
        transactionType: 'charge',
        paymentStatus: 'charged_to_room',
        referenceId: linkedRes?.reference,
      });
    }

    const updatedFolio: GuestFolio = {
      ...existingFolio,
      guestName: nextGuestName,
      roomNumber: nextRoomNumber,
      transactions: nextTransactions,
    };

    set((s) => ({
      activeStays: s.activeStays.map((st) => (st.id === stayId ? updatedStay : st)),
      reservations: updatedReservation
        ? s.reservations.map((r) => (r.id === updatedReservation.id ? updatedReservation : r))
        : s.reservations,
      rooms: roomChanged
        ? s.rooms.map((rm) => {
            if (rm.id === prevRoomId) {
              return { ...rm, occupancyStatus: 'AVAILABLE', housekeepingStatus: 'DIRTY' };
            }
            if (rm.id === nextRoomId) {
              return { ...rm, occupancyStatus: 'OCCUPIED' };
            }
            return rm;
          })
        : s.rooms,
      folios: {
        ...s.folios,
        [stayId]: updatedFolio,
      },
    }));

    // Sync room move immediately to backend room statuses
    if (roomChanged && typeof window !== 'undefined' && typeof fetch === 'function') {
      void fetch(`/api/rooms/${encodeURIComponent(prevRoomId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupancyStatus: 'AVAILABLE' }),
      }).catch(() => {});
      void fetch(`/api/rooms/${encodeURIComponent(nextRoomId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupancyStatus: 'OCCUPIED' }),
      }).catch(() => {});
    }

    const changeSummary: string[] = [];
    if (nextCheckOut !== prevCheckOut || nextCheckIn !== prevCheckIn) {
      changeSummary.push(`dates ${nextCheckIn} -> ${nextCheckOut} (${nextNights}n)`);
    }
    if (nextCheckOutTime !== (stay.expectedCheckOutTime || DEFAULT_CHECKOUT_TIME)) {
      changeSummary.push(`checkout time ${formatCheckoutTime12h(nextCheckOutTime)}`);
    }
    if (roomChanged) {
      changeSummary.push(`moved Room ${stay.roomNumber} -> Room ${nextRoomNumber}`);
    }
    if (nextGuestName !== stay.guestName) {
      changeSummary.push(`guest "${stay.guestName}" -> "${nextGuestName}"`);
    }
    if (paidDelta !== 0 || nextTag !== linkedRes?.paymentTag) {
      changeSummary.push(`paid ₦${nextPaid.toLocaleString()}${nextTag ? ` (${nextTag})` : ''}`);
    }
    if (updates.extraCharge && updates.extraCharge.amount > 0) {
      changeSummary.push(`charge "${updates.extraCharge.description.trim()}" ₦${updates.extraCharge.amount.toLocaleString()}`);
    }

    const summaryText = changeSummary.length > 0 ? changeSummary.join(' · ') : 'details updated';
    const user = get().currentUser;

    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'STAY_UPDATED',
      department: 'front_desk',
      details: `Updated active stay for ${nextGuestName} (Room ${nextRoomNumber}): ${summaryText}`,
      targetId: stayId,
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'booking',
      action: nextCheckOut > prevCheckOut ? 'Extended Guest Stay' : 'Edited Active Stay',
      details: `${nextGuestName} · Room ${nextRoomNumber}${linkedRes ? ` (${linkedRes.reference})` : ''}: ${summaryText}.`,
      targetRef: linkedRes?.reference || `Room ${nextRoomNumber}`,
    });

    return { stay: updatedStay, reservation: updatedReservation };
  },

  undoCheckIn: (stayId: string, mode: 'revert_confirmed' | 'cancel_booking') => {
    const state = get();
    const stay = state.activeStays.find((s) => s.id === stayId);
    if (!stay) return;

    const linkedRes = state.reservations.find((r) => r.id === stay.reservationId);
    const nowIso = new Date().toISOString();
    const nextRoomOcc = mode === 'revert_confirmed' ? 'RESERVED' : 'AVAILABLE';

    set((s) => ({
      activeStays: s.activeStays.map((st) =>
        st.id === stayId
          ? {
              ...st,
              status: 'cancelled',
              accessCodeStatus: 'EXPIRED',
              checkOutTime: nowIso,
            }
          : st
      ),
      reservations: s.reservations.map((r) =>
        r.id === stay.reservationId
          ? {
              ...r,
              status: mode === 'revert_confirmed' ? 'confirmed' : 'cancelled',
              paymentStatus:
                mode === 'cancel_booking' && r.depositPaid > 0 ? 'refunded' : r.paymentStatus,
            }
          : r
      ),
      rooms: s.rooms.map((rm) =>
        rm.id === stay.roomId || rm.roomNumber === stay.roomNumber
          ? { ...rm, occupancyStatus: nextRoomOcc }
          : rm
      ),
    }));

    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      void fetch(`/api/rooms/${encodeURIComponent(stay.roomId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupancyStatus: nextRoomOcc }),
      }).catch(() => {});
    }

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: mode === 'revert_confirmed' ? 'CHECKIN_REVERTED' : 'STAY_CANCELLED',
      department: 'front_desk',
      details:
        mode === 'revert_confirmed'
          ? `Reverted check-in for ${stay.guestName} (Room ${stay.roomNumber}) back to Confirmed.`
          : `Cancelled active stay for ${stay.guestName} (Room ${stay.roomNumber}) and freed room.`,
      targetId: stayId,
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'booking',
      action: mode === 'revert_confirmed' ? 'Reverted Check-In' : 'Cancelled Active Stay',
      details:
        mode === 'revert_confirmed'
          ? `Reverted ${stay.guestName} (Room ${stay.roomNumber}${linkedRes ? `, ${linkedRes.reference}` : ''}) back to Confirmed.`
          : `Cancelled stay for ${stay.guestName} (Room ${stay.roomNumber}${linkedRes ? `, ${linkedRes.reference}` : ''}) and marked room Available.`,
      targetRef: linkedRes?.reference || `Room ${stay.roomNumber}`,
    });
  },

  runAutoCheckoutOverdueStays: (nowMs: number = Date.now()) => {
    const state = get();
    const dueStays = state.activeStays.filter((st) => isStayDueForAutoCheckout(st, nowMs));
    if (dueStays.length === 0) return [];

    const dueStayIds = new Set(dueStays.map((st) => st.id));
    const dueResIds = new Set(dueStays.map((st) => st.reservationId));
    const nowIso = new Date(nowMs).toISOString();

    // Only free rooms that do NOT have another still-active stay on them
    const remainingActiveRoomIds = new Set<string>();
    const remainingActiveRoomNums = new Set<string>();
    for (const st of state.activeStays) {
      if (st.status === 'active' && !dueStayIds.has(st.id)) {
        remainingActiveRoomIds.add(st.roomId);
        remainingActiveRoomNums.add(st.roomNumber);
      }
    }

    const freedRoomIds = new Set<string>();
    const freedRoomNums = new Set<string>();
    for (const st of dueStays) {
      if (!remainingActiveRoomIds.has(st.roomId) && !remainingActiveRoomNums.has(st.roomNumber)) {
        freedRoomIds.add(st.roomId);
        freedRoomNums.add(st.roomNumber);
      }
    }

    const updatedFolios = { ...state.folios };
    for (const st of dueStays) {
      if (updatedFolios[st.id] && updatedFolios[st.id].status !== 'closed') {
        updatedFolios[st.id] = {
          ...updatedFolios[st.id],
          status: 'closed',
          closedAt: nowIso,
        };
      }
    }

    set((s) => ({
      activeStays: s.activeStays.map((st) =>
        dueStayIds.has(st.id)
          ? {
              ...st,
              status: 'completed',
              accessCodeStatus: 'EXPIRED',
              checkOutTime: nowIso,
              autoCheckedOut: true,
            }
          : st
      ),
      reservations: s.reservations.map((r) => {
        if (!dueResIds.has(r.id)) return r;
        const fullyPaid = (Number(r.depositPaid) || 0) >= (Number(r.totalAmount) || 0);
        return {
          ...r,
          status: 'checked_out',
          autoCheckedOut: true,
          paymentStatus: fullyPaid ? 'paid' : r.paymentStatus,
        };
      }),
      rooms: s.rooms.map((rm) =>
        freedRoomIds.has(rm.id) || freedRoomNums.has(rm.roomNumber)
          ? { ...rm, occupancyStatus: 'AVAILABLE', housekeepingStatus: 'DIRTY' }
          : rm
      ),
      folios: updatedFolios,
    }));

    const isTestEnv =
      typeof process !== 'undefined' &&
      (process.env?.NODE_ENV === 'test' || Boolean(process.env?.VITEST));

    for (const st of dueStays) {
      const linkedRes = state.reservations.find((r) => r.id === st.reservationId);
      const timeLabel = formatCheckoutTime12h(st.expectedCheckOutTime || DEFAULT_CHECKOUT_TIME);

      get().recordAudit({
        userId: 'system-autocheckout',
        userName: 'Automatic Checkout',
        role: 'owner_admin',
        action: 'AUTO_CHECKOUT_COMPLETED',
        department: 'front_desk',
        details: `Automatically checked out ${st.guestName} from Room ${st.roomNumber} (${st.expectedCheckOutDate} ${timeLabel}). Access key expired and room set to DIRTY.`,
        targetId: st.id,
      });

      get().addNotification({
        type: 'checkout',
        title: `Auto Check-Out (${timeLabel})`,
        message: `${st.guestName} (Room ${st.roomNumber}) was automatically checked out at scheduled checkout time (${st.expectedCheckOutDate} ${timeLabel}).`,
        priority: 'medium',
      });

      logStaffActivity({
        portal: 'room_staff',
        category: 'booking',
        action: `Auto Check-Out (${timeLabel})`,
        details: `Automatically checked out ${st.guestName} from Room ${st.roomNumber}${linkedRes ? ` (${linkedRes.reference})` : ''} after ${st.expectedCheckOutDate} ${timeLabel}. Room set to AVAILABLE / DIRTY.`,
        targetRef: linkedRes?.reference || `Room ${st.roomNumber}`,
      });

      if (!isTestEnv && typeof window !== 'undefined' && typeof fetch === 'function') {
        void fetch('/api/bookings/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId: linkedRes?.id,
            reference: linkedRes?.reference,
            stayId: st.id,
            guestName: linkedRes?.guestName || st.guestName,
            guestEmail: linkedRes?.guestEmail,
            roomId: st.roomId,
            roomNumber: st.roomNumber,
            roomCategory: linkedRes?.roomCategory,
            checkIn: linkedRes?.checkInDate,
            checkOut: linkedRes?.checkOutDate || st.expectedCheckOutDate,
          }),
        }).catch(() => {});
      }
    }

    return dueStays.map((st) => ({
      stayId: st.id,
      guestName: st.guestName,
      roomNumber: st.roomNumber,
    }));
  },

  checkOutGuest: (stayId: string, finalPaymentMethod: PaymentMethod) => {
    const state = get();
    const stay = state.activeStays.find((s) => s.id === stayId);
    if (!stay) {
      throw new Error(`Active stay not found: ${stayId}`);
    }

    const linkedReservation = state.reservations.find((r) => r.id === stay.reservationId);

    const nowIso = new Date().toISOString();
    const receiptId = `RCP-${Date.now().toString().slice(-6)}`;
    const currentFolio = state.folios[stayId] || {
      id: stay.folioId,
      stayId,
      guestId: stay.guestId,
      guestName: stay.guestName,
      roomNumber: stay.roomNumber,
      createdAt: stay.checkInTime,
      status: 'open',
      transactions: [],
    };

    // Calculate current financial summary to settle balance
    const summary = calculateFolioSummary(currentFolio);
    const updatedTransactions = [...currentFolio.transactions];

    if (summary.outstandingBalance > 0) {
      updatedTransactions.push({
        id: `tx-final-${Date.now()}`,
        stayId,
        folioId: currentFolio.id,
        timestamp: nowIso,
        department: 'front_desk',
        description: `Checkout Settlement Balance Payment via ${finalPaymentMethod.replace('_', ' ').toUpperCase()}`,
        amount: summary.outstandingBalance,
        transactionType: 'payment',
        paymentMethod: finalPaymentMethod,
        paymentStatus: 'paid',
        referenceId: receiptId,
      });
    }

    const closedFolio: GuestFolio = {
      ...currentFolio,
      closedAt: nowIso,
      status: 'closed',
      transactions: updatedTransactions,
    };

    // Update state: complete stay, expire code, room to AVAILABLE and DIRTY
    set((s) => ({
      activeStays: s.activeStays.map((st) =>
        st.id === stayId
          ? {
              ...st,
              status: 'completed',
              accessCodeStatus: 'EXPIRED',
              checkOutTime: nowIso,
            }
          : st
      ),
      reservations: s.reservations.map((res) =>
        res.id === stay.reservationId
          ? {
              ...res,
              status: 'checked_out',
              depositPaid: Math.max(Number(res.depositPaid) || 0, Number(res.totalAmount) || 0),
              paymentStatus: 'paid',
              paymentMethod: res.paymentMethod || finalPaymentMethod,
            }
          : res
      ),
      rooms: s.rooms.map((rm) =>
        rm.id === stay.roomId || rm.roomNumber === stay.roomNumber
          ? {
              ...rm,
              occupancyStatus: 'AVAILABLE',
              housekeepingStatus: 'DIRTY',
            }
          : rm
      ),
      folios: {
        ...s.folios,
        [stayId]: closedFolio,
      },
    }));

    const user = get().currentUser;
    get().recordAudit({
      userId: user.id,
      userName: user.name,
      role: user.role,
      action: 'CHECKOUT_COMPLETED',
      department: 'front_desk',
      details: `Completed checkout for ${stay.guestName} (Room ${stay.roomNumber}). Code expired. Room set to DIRTY. Receipt: ${receiptId}`,
      targetId: stayId,
    });

    get().addNotification({
      type: 'checkout',
      title: 'Guest Checkout Completed',
      message: `${stay.guestName} checked out of Room ${stay.roomNumber}. Final statement generated (${receiptId}). Room ready for housekeeping.`,
      priority: 'high',
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'booking',
      action: 'Checked Out Guest',
      details: `Checked out ${stay.guestName} from Room ${stay.roomNumber} via ${finalPaymentMethod.replace('_', ' ').toUpperCase()}. Receipt: ${receiptId}. Room marked DIRTY.`,
      targetRef: receiptId,
    });

    // Sync checkout to backend & automatically send post-stay appreciation email
    const isTestEnv =
      typeof process !== 'undefined' &&
      (process.env?.NODE_ENV === 'test' || Boolean(process.env?.VITEST));

    if (!isTestEnv && typeof window !== 'undefined' && typeof fetch === 'function') {
      void fetch('/api/bookings/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: linkedReservation?.id,
          reference: linkedReservation?.reference,
          stayId: stay.id,
          guestName: linkedReservation?.guestName || stay.guestName,
          guestEmail: linkedReservation?.guestEmail,
          roomId: stay.roomId,
          roomNumber: stay.roomNumber,
          roomCategory: linkedReservation?.roomCategory,
          checkIn: linkedReservation?.checkInDate,
          checkOut: linkedReservation?.checkOutDate || stay.expectedCheckOutDate,
          receiptId,
        }),
      })
        .then(() => {
          try {
            if (typeof BroadcastChannel !== 'undefined') {
              const syncCh = new BroadcastChannel('paramount-room-sync');
              syncCh.postMessage({ type: 'checkout', stayId });
              syncCh.close();
            }
          } catch {
            // ignore
          }
        })
        .catch(() => {
          // Ignore transient network errors; room state still syncs cleanly
        });
    }

    return { folio: closedFolio, receiptId };
  },
});
