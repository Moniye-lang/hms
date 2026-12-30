/**
 * Reservations & Stays Lifecycle Slice
 */

import type { StateCreator } from 'zustand';
import type {
  HotelState,
  Reservation,
  Stay,
  PaymentMethod,
  GuestFolio,
  LedgerTransaction,
} from '../types';
import { initialReservations, initialStays, initialFolios } from '../seedData';
import { generateUniqueAccessCode } from '@/lib/accessCode';
import { calculateFolioSummary } from '@/lib/ledgerCalculations';
import { logStaffActivity } from '@/lib/logStaffActivity';

export interface ReservationsSlice {
  reservations: Reservation[];
  activeStays: Stay[];
  createReservation: (data: Omit<Reservation, 'id' | 'createdAt'>) => Reservation;
  acceptReservation: (reservationId: string) => void;
  declineReservation: (reservationId: string) => void;
  checkInGuest: (reservationId: string, assignedRoomId: string) => { stay: Stay; accessCode: string };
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

    const newStay: Stay = {
      id: stayId,
      reservationId: reservation.id,
      guestId: reservation.guestId,
      guestName: reservation.guestName,
      roomId: resolvedRoomId,
      roomNumber: resolvedRoomNumber,
      checkInTime: nowIso,
      expectedCheckOutDate: reservation.checkOutDate,
      status: 'active',
      accessCode,
      accessCodeStatus: 'ACTIVE',
      folioId,
    };

    // Calculate nights (zero tax — transparent direct nightly rates)
    const checkIn = new Date(reservation.checkInDate);
    const checkOut = new Date(reservation.checkOutDate);
    const nights = Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24)));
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

    // Update state
    set((s) => ({
      reservations: s.reservations.map((r) =>
        r.id === reservation.id
          ? { ...r, status: 'checked_in', roomId: resolvedRoomId, roomNumber: resolvedRoomNumber, accessCode }
          : r
      ),
      activeStays: [newStay, ...s.activeStays],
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
