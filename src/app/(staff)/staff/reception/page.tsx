'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  Calendar,
  Plus,
  LogIn,
  LogOut,
  Users,
  Layers,
  Filter,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  KeyRound,
  DollarSign,
  RotateCcw,
  Copy,
  Check,
  ArrowRight,
  History,
  Search,
  X,
  Tag,
  Edit,
} from 'lucide-react';
import { useHotelStore, useHydratedHotelStore } from '@/store';
import { logStaffActivity } from '@/lib/logStaffActivity';
import type {
  Room,
  Reservation,
  Stay,
  HousekeepingStatus,
  RoomOccupancyStatus,
  PaymentMethod,
  PaymentStatus,
  ActiveStayUpdatePayload,
} from '@/store/types';
import {
  ReceptionKPIs,
  RoomGrid,
  ReservationsTable,
  WalkInModal,
  CheckInModal,
  CheckOutModal,
  EditActiveStayModal,
  computeReceptionKPIs,
} from '@/components/reception';
import type { PaymentTagPayload } from '@/components/reception/ReservationsTable';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import { formatCheckoutTime12h, getTodayDateString } from '@/lib/dateUtils';
import { calculateFolioSummary } from '@/lib/ledgerCalculations';

export default function ReceptionPage() {
  // Store subscriptions
  const store = useHotelStore();
  const hydrated = useHydratedHotelStore((state) => !!state.currentUser);

  // Operational Date (auto-tracks live hotel today across midnight/focus so dates never slip backward)
  const [operationalDate, setOperationalDate] = useState<string>(() => getTodayDateString());
  const [manualOpsDate, setManualOpsDate] = useState<boolean>(false);

  useEffect(() => {
    const syncLiveDateAndAutoCheckout = () => {
      if (!manualOpsDate) {
        const liveToday = getTodayDateString();
        setOperationalDate((prev) => (prev !== liveToday ? liveToday : prev));
      }
      const checkedOut = useHotelStore.getState().runAutoCheckoutOverdueStays();
      if (checkedOut.length > 0) {
        const names = checkedOut.map((c) => `${c.guestName} (Rm ${c.roomNumber})`).join(', ');
        showFeedback(
          `Automatic checkout completed for ${checkedOut.length} stay${checkedOut.length > 1 ? 's' : ''}: ${names}.`,
          'info'
        );
      }
    };

    syncLiveDateAndAutoCheckout();
    const timer = setInterval(syncLiveDateAndAutoCheckout, 60_000);
    const onFocusOrVis = () => {
      if (document.visibilityState === 'visible') {
        syncLiveDateAndAutoCheckout();
      }
    };
    window.addEventListener('focus', onFocusOrVis);
    document.addEventListener('visibilitychange', onFocusOrVis);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVis);
      document.removeEventListener('visibilitychange', onFocusOrVis);
    };
  }, [manualOpsDate]);

  // Active Main Tab: 'rooms' | 'reservations' | 'stays' | 'history'
  const [activeMainTab, setActiveMainTab] = useState<'rooms' | 'reservations' | 'stays' | 'history'>('rooms');
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState<'all' | 'past' | 'checked_out' | 'cancelled'>('all');

  // Modals state
  const [isWalkInOpen, setIsWalkInOpen] = useState(false);
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [isCheckOutOpen, setIsCheckOutOpen] = useState(false);
  const [editingStay, setEditingStay] = useState<Stay | null>(null);

  // Contextual targets for modals
  const [contextualRoom, setContextualRoom] = useState<Room | null>(null);
  const [contextualReservation, setContextualReservation] = useState<Reservation | null>(null);
  const [contextualStay, setContextualStay] = useState<Stay | null>(null);

  // Shared Quick Payment Tag Editor Modal (used from Active Stays & Reservation History tabs)
  const [paymentEditRes, setPaymentEditRes] = useState<Reservation | null>(null);
  const [paymentEditAmountInput, setPaymentEditAmountInput] = useState<string>('');
  const [paymentEditStatus, setPaymentEditStatus] = useState<PaymentStatus>('pending');
  const [paymentEditMethod, setPaymentEditMethod] = useState<PaymentMethod>('bank_transfer');
  const [paymentEditTag, setPaymentEditTag] = useState<string>('');

  const paymentEditAmount = useMemo(() => {
    const parsed = parseFloat(paymentEditAmountInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [paymentEditAmountInput]);

  // Status Toast / Notification Banner (Zero CLS floating toast)
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const [copiedStayCode, setCopiedStayCode] = useState<string | null>(null);

  const showFeedback = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setFeedbackMessage({ text, type });
    setTimeout(() => {
      setFeedbackMessage(null);
    }, 4500);
  };

  const handleCopyAccessCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedStayCode(code);
    setTimeout(() => setCopiedStayCode(null), 2000);
  };

  // Exclude reservations whose check-out date has already passed from Reservations & Arrivals
  // (never hide an actively checked-in guest)
  const currentReservations = useMemo(() => {
    return store.reservations.filter(
      (r) => r.status === 'checked_in' || !r.checkOutDate || r.checkOutDate >= operationalDate
    );
  }, [store.reservations, operationalDate]);

  // Complete reservation history (sorted newest-first) for the Reservation History tab
  const allReservationHistory = useMemo(() => {
    return [...store.reservations].sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });
  }, [store.reservations]);

  const filteredReservationHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return allReservationHistory.filter((r) => {
      if (historyStatus === 'past') {
        if (!r.checkOutDate || r.checkOutDate >= operationalDate) return false;
      } else if (historyStatus === 'checked_out') {
        if (r.status !== 'checked_out') return false;
      } else if (historyStatus === 'cancelled') {
        if (r.status !== 'cancelled') return false;
      }
      if (!q) return true;
      return (
        r.reference.toLowerCase().includes(q) ||
        r.guestName.toLowerCase().includes(q) ||
        (r.guestEmail || '').toLowerCase().includes(q) ||
        (r.guestPhone || '').toLowerCase().includes(q) ||
        (r.paymentTag || '').toLowerCase().includes(q) ||
        String(r.roomNumber || '').toLowerCase().includes(q)
      );
    });
  }, [allReservationHistory, historySearch, historyStatus, operationalDate]);

  // Compute live reception KPIs
  const kpiStats = useMemo(() => {
    if (!hydrated) {
      return {
        totalRooms: 17,
        availableRooms: 17,
        occupiedRooms: 0,
        reservedRooms: 0,
        roomsNeedingCleaning: 0,
        expectedArrivalsToday: 0,
        expectedDeparturesToday: 0,
        occupancyRate: 0,
        todayAccommodationRevenue: 0,
      };
    }
    return computeReceptionKPIs(
      store.rooms,
      currentReservations,
      store.activeStays,
      store.folios,
      operationalDate
    );
  }, [hydrated, store.rooms, currentReservations, store.activeStays, store.folios, operationalDate]);

  // Handlers for Room State Machine Updates
  const handleUpdateHousekeeping = (roomId: string, status: HousekeepingStatus) => {
    store.updateHousekeepingStatus(roomId, status);
    const room = store.rooms.find((r) => r.id === roomId || r.roomNumber === roomId);
    showFeedback(`Room ${room?.roomNumber || roomId} housekeeping status set to ${status}.`);
  };

  const handleUpdateOccupancy = (roomId: string, status: RoomOccupancyStatus) => {
    store.updateRoomStatus(roomId, status);
    const room = store.rooms.find((r) => r.id === roomId || r.roomNumber === roomId);
    showFeedback(`Room ${room?.roomNumber || roomId} occupancy set to ${status}.`);
  };

  // Handlers for Walk-In Booking
  const handleStartWalkIn = (room?: Room) => {
    setContextualRoom(room || null);
    setIsWalkInOpen(true);
  };

  const handleConfirmWalkIn = (
    data: Omit<Reservation, 'id' | 'createdAt'>,
    checkInImmediately: boolean
  ) => {
    // 1. Create Reservation in store
    const createdRes = store.createReservation(data);

    logStaffActivity({
      portal: 'room_staff',
      category: 'booking',
      action: checkInImmediately ? 'Walk-In Booking & Check-In' : 'Walk-In Booking Created',
      details: `Walk-in for ${data.guestName} · Room ${data.roomNumber} (${data.checkInDate} to ${data.checkOutDate}).`,
      targetRef: createdRes.reference,
    });

    if (checkInImmediately) {
      // 2. Immediate Check-In
      const checkInResult = store.checkInGuest(createdRes.id, data.roomId);
      showFeedback(
        `Walk-In guest ${data.guestName} checked in to Room ${data.roomNumber}. Access code: ${checkInResult.accessCode}`
      );
      return {
        reservation: createdRes,
        stay: checkInResult.stay,
        accessCode: checkInResult.accessCode,
      };
    } else {
      showFeedback(`Walk-In reservation ${createdRes.reference} confirmed for ${data.guestName}.`);
      return { reservation: createdRes };
    }
  };

  // Handlers for Check-In Workflow
  const handleStartCheckIn = (resOrRoom?: Reservation | Room) => {
    if (resOrRoom && 'guestName' in resOrRoom) {
      setContextualReservation(resOrRoom as Reservation);
      setContextualRoom(null);
    } else if (resOrRoom && 'roomNumber' in resOrRoom) {
      setContextualRoom(resOrRoom as Room);
      setContextualReservation(null);
    } else {
      setContextualReservation(null);
      setContextualRoom(null);
    }
    setIsCheckInOpen(true);
  };

  const handleConfirmCheckIn = (reservationId: string, assignedRoomId: string) => {
    const result = store.checkInGuest(reservationId, assignedRoomId);
    showFeedback(
      `Guest ${result.stay.guestName} successfully checked in to Room ${result.stay.roomNumber}. Key code: ${result.accessCode}`
    );
    return result;
  };

  // Handlers for Check-Out Workflow
  const handleStartCheckOut = (stay?: Stay) => {
    setContextualStay(stay || null);
    setIsCheckOutOpen(true);
  };

  const handleOpenEditStay = (stay: Stay) => {
    setEditingStay(stay);
  };

  const handleOpenEditStayFromReservation = (res: Reservation) => {
    const activeStay = store.activeStays.find(
      (s) => s.reservationId === res.id && s.status === 'active'
    );
    if (activeStay) {
      setEditingStay(activeStay);
    } else {
      showFeedback(`No active stay found for ${res.reference}.`, 'error');
    }
  };

  const handleSaveActiveStay = (stayId: string, updates: ActiveStayUpdatePayload) => {
    const { stay } = store.updateActiveStay(stayId, updates);
    showFeedback(
      `Updated stay for ${stay.guestName} (Room ${stay.roomNumber}) — checkout ${stay.expectedCheckOutDate} at ${formatCheckoutTime12h(stay.expectedCheckOutTime)}.`
    );
  };

  const handleUndoCheckIn = (stayId: string, mode: 'revert_confirmed' | 'cancel_booking') => {
    const stay = store.activeStays.find((s) => s.id === stayId);
    store.undoCheckIn(stayId, mode);
    showFeedback(
      mode === 'revert_confirmed'
        ? `Reverted ${stay?.guestName || 'guest'} (Room ${stay?.roomNumber || ''}) back to Confirmed.`
        : `Cancelled stay for ${stay?.guestName || 'guest'} and released Room ${stay?.roomNumber || ''}.`,
      'info'
    );
  };

  const handleConfirmCheckOut = (stayId: string, finalPaymentMethod: PaymentMethod) => {
    const stay = store.activeStays.find((s) => s.id === stayId);
    const linkedRes = stay
      ? store.reservations.find((r) => r.id === stay.reservationId)
      : undefined;
    const result = store.checkOutGuest(stayId, finalPaymentMethod);
    const emailSuffix = linkedRes?.guestEmail
      ? ` Appreciation email sent to ${linkedRes.guestEmail}.`
      : '';
    showFeedback(
      `Completed check-out for ${stay?.guestName || 'guest'} (Room ${stay?.roomNumber || ''}). Final receipt: ${result.receiptId}.${emailSuffix}`
    );
    return result;
  };

  // Reservation Actions (Cancel, Reassign, Record Deposit, Edit)
  const handleUpdateReservation = (resId: string, updates: Partial<Reservation>) => {
    useHotelStore.setState((state) => ({
      reservations: state.reservations.map((r) => (r.id === resId ? { ...r, ...updates } : r)),
    }));
    showFeedback(`Reservation ${resId} updated successfully.`);
  };

  const handleCancelReservation = (resId: string) => {
    const res = store.reservations.find((r) => r.id === resId);
    if (!res) return;

    useHotelStore.setState((state) => ({
      reservations: state.reservations.map((r) =>
        r.id === resId ? { ...r, status: 'cancelled', paymentStatus: r.depositPaid > 0 ? 'refunded' : r.paymentStatus } : r
      ),
      rooms: state.rooms.map((rm) =>
        rm.id === res.roomId && rm.occupancyStatus === 'RESERVED'
          ? { ...rm, occupancyStatus: 'AVAILABLE' }
          : rm
      ),
    }));

    store.recordAudit({
      userId: store.currentUser.id,
      userName: store.currentUser.name,
      role: store.currentUser.role,
      action: 'RESERVATION_CANCELLED',
      department: 'front_desk',
      details: `Reservation ${res.reference} for ${res.guestName} was cancelled. Room ${res.roomNumber} released.`,
      targetId: resId,
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'booking',
      action: 'Cancelled Reservation',
      details: `Cancelled ${res.reference} for ${res.guestName}. Room ${res.roomNumber} released back to AVAILABLE.`,
      targetRef: res.reference,
    });

    showFeedback(`Reservation ${res.reference} has been cancelled.`);
  };

  const handleReassignRoom = (resId: string, newRoomId: string, newRoomNumber: string) => {
    const res = store.reservations.find((r) => r.id === resId);
    if (!res) return;

    useHotelStore.setState((state) => ({
      reservations: state.reservations.map((r) =>
        r.id === resId ? { ...r, roomId: newRoomId, roomNumber: newRoomNumber } : r
      ),
    }));

    store.recordAudit({
      userId: store.currentUser.id,
      userName: store.currentUser.name,
      role: store.currentUser.role,
      action: 'ROOM_REASSIGNED',
      department: 'front_desk',
      details: `Reassigned reservation ${res.reference} from Room ${res.roomNumber} to Room ${newRoomNumber}`,
      targetId: resId,
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'room',
      action: 'Reassigned Room',
      details: `Moved ${res.guestName} (${res.reference}) from Room ${res.roomNumber} to Room ${newRoomNumber}.`,
      targetRef: `Room ${newRoomNumber}`,
    });

    showFeedback(`Reservation ${res.reference} reassigned to Room ${newRoomNumber}.`);
  };

  const handleRecordDeposit = (resId: string, amount: number, method: PaymentMethod) => {
    const res = store.reservations.find((r) => r.id === resId);
    if (!res) return;

    const newDeposit = res.depositPaid + amount;
    const newStatus: PaymentStatus = newDeposit >= res.totalAmount ? 'paid' : 'partially_paid';
    handleUpdatePayment(resId, {
      depositPaid: newDeposit,
      paymentStatus: newStatus,
      paymentMethod: method,
      paymentTag: res.paymentTag || '',
    });
  };

  const handleUpdatePayment = (resId: string, payment: PaymentTagPayload) => {
    const res = store.reservations.find((r) => r.id === resId);
    if (!res) return;

    const prevPaid = Number(res.depositPaid) || 0;
    const nextPaid = Math.max(0, Number(payment.depositPaid) || 0);
    const delta = Math.round((nextPaid - prevPaid) * 100) / 100;
    const cleanTag = payment.paymentTag.trim();

    useHotelStore.setState((state) => {
      const nextReservations = state.reservations.map((r) =>
        r.id === resId
          ? {
              ...r,
              depositPaid: nextPaid,
              paymentStatus: payment.paymentStatus,
              paymentMethod: payment.paymentMethod,
              paymentTag: cleanTag || undefined,
            }
          : r
      );

      // Keep active in-house stay folio synced if staff adjusts payment while guest is checked in
      const matchingStay = state.activeStays.find(
        (st) => st.reservationId === resId && st.status === 'active'
      );
      let nextFolios = state.folios;
      if (matchingStay && delta !== 0 && state.folios[matchingStay.id]) {
        const existingFolio = state.folios[matchingStay.id];
        const tagNote = cleanTag ? ` — ${cleanTag}` : '';
        nextFolios = {
          ...state.folios,
          [matchingStay.id]: {
            ...existingFolio,
            transactions: [
              ...existingFolio.transactions,
              {
                id: `tx-pay-${Date.now()}`,
                stayId: matchingStay.id,
                folioId: existingFolio.id,
                timestamp: new Date().toISOString(),
                department: 'front_desk',
                description:
                  delta > 0
                    ? `Customer Payment Tagged (${payment.paymentMethod.replace('_', ' ')})${tagNote}`
                    : `Customer Payment Adjustment${tagNote}`,
                amount: Math.abs(delta),
                transactionType: delta > 0 ? 'payment' : 'refund',
                paymentMethod: payment.paymentMethod,
                paymentStatus: 'paid',
                referenceId: res.reference,
              },
            ],
          },
        };
      }

      return {
        reservations: nextReservations,
        folios: nextFolios,
      };
    });

    const methodLabel =
      payment.paymentMethod === 'bank_transfer'
        ? 'Bank Transfer'
        : payment.paymentMethod === 'credit_card'
        ? 'POS / Card'
        : payment.paymentMethod === 'cash'
        ? 'Cash'
        : 'Online';

    store.recordAudit({
      userId: store.currentUser.id,
      userName: store.currentUser.name,
      role: store.currentUser.role,
      action: 'PAYMENT_TAG_UPDATED',
      department: 'front_desk',
      details: `Updated payment for ${res.guestName} (${res.reference}): ${formatCurrency(nextPaid)} (${payment.paymentStatus.replace('_', ' ')}, ${methodLabel}${cleanTag ? `, Tag: ${cleanTag}` : ''})`,
      targetId: resId,
    });

    logStaffActivity({
      portal: 'room_staff',
      category: 'booking',
      action: 'Tagged / Edited Customer Payment',
      details: `${res.guestName} (${res.reference}): ${formatCurrency(nextPaid)} of ${formatCurrency(res.totalAmount)} · ${payment.paymentStatus.replace('_', ' ')} · ${methodLabel}${cleanTag ? ` · Tag: "${cleanTag}"` : ''}.`,
      targetRef: res.reference,
    });

    showFeedback(
      `Payment updated for ${res.guestName}: ${formatCurrency(nextPaid)} (${methodLabel}${cleanTag ? ` · ${cleanTag}` : ''}).`
    );
  };

  const openQuickPaymentEditor = (res: Reservation) => {
    setPaymentEditRes(res);
    const existingPaid = Math.max(0, Number(res.depositPaid) || 0);
    setPaymentEditAmountInput(existingPaid > 0 ? String(existingPaid) : '');
    setPaymentEditStatus(res.paymentStatus || 'pending');
    setPaymentEditMethod(res.paymentMethod || 'bank_transfer');
    setPaymentEditTag(res.paymentTag || '');
  };

  // Active checked-in stays
  const activeStaysList = useMemo(() => {
    return store.activeStays.filter((s) => s.status === 'active');
  }, [store.activeStays]);

  // Tab 3 Folio Metrics
  const staysSummaryMetrics = useMemo(() => {
    let totalOutstanding = 0;
    let departuresToday = 0;

    for (const stay of activeStaysList) {
      const folio = store.folios[stay.id];
      if (folio) {
        const sum = calculateFolioSummary(folio);
        totalOutstanding += sum.outstandingBalance;
      }
      if (stay.expectedCheckOutDate === operationalDate) {
        departuresToday += 1;
      }
    }

    return {
      activeGuests: activeStaysList.length,
      totalOutstanding,
      departuresToday,
    };
  }, [activeStaysList, store.folios, operationalDate]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1E293B] flex flex-col">
      {/* 1. Header: Dark Command Bar */}
      <div className="bg-white border-b border-[#E5D8B0] shadow-sm py-5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Title & Brand Badge */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/30 flex items-center justify-center shadow-xs">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B]">
                  Front Desk Reception &amp; Room Operations
                </h1>
                <p className="text-xs text-[#334155]">
                  Paramount Place &bull; Live Room Availability, Reservations &amp; Folio Settlement
                </p>
              </div>
            </div>

            {/* Sleek Action Ribbon */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {/* Clean Operational Date Pill */}
              <div className="inline-flex items-center gap-2 h-9 bg-[#FBF5DF] px-3.5 rounded-xl border border-[#E5D8B0] text-xs shadow-xs whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-[#8E7322] shrink-0" />
                <span className="text-[11px] text-[#475569] font-semibold whitespace-nowrap shrink-0">
                  Ops Date:
                </span>
                <input
                  type="date"
                  value={operationalDate}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setOperationalDate(nextVal);
                    setManualOpsDate(nextVal !== getTodayDateString());
                  }}
                  className="!w-auto bg-transparent border-none text-xs font-bold text-[#1E293B] focus:outline-none cursor-pointer"
                />
                {manualOpsDate && (
                  <button
                    type="button"
                    onClick={() => {
                      setOperationalDate(getTodayDateString());
                      setManualOpsDate(false);
                    }}
                    className="text-[10px] font-bold text-gold-700 hover:underline cursor-pointer"
                    title="Reset Ops Date to today"
                  >
                    Today
                  </button>
                )}
              </div>

              {/* Gold Walk-In CTA */}
              <button
                type="button"
                onClick={() => handleStartWalkIn()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F24] hover:from-[#DFB76C] hover:to-[#D4AF37] text-charcoal-950 text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Walk-In Booking</span>
              </button>

              {/* Navy Check-In CTA */}
              <button
                type="button"
                onClick={() => handleStartCheckIn()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#1A2B4C] hover:bg-[#223863] text-white text-xs font-semibold border border-[#E5D8B0] shadow-xs transition-all cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#DFB76C]" />
                <span>Check-In Guest</span>
              </button>

              {/* Luxury Outline Express Check-Out */}
              <button
                type="button"
                onClick={() => handleStartCheckOut()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold border border-[#E5D8B0] text-[#1E293B] hover:bg-white/10 transition-all cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-[#334155]" />
                <span>Express Check-Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Page Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6 w-full">
        {/* Floating Toast Notification (Zero CLS layout shift) */}
        {feedbackMessage && (
          <div className="fixed bottom-6 right-6 z-50 max-w-md p-4 rounded-2xl shadow-luxury-lg border border-[#D4AF37]/60 bg-[#1E293B] text-[#FDF8E7] flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#E5C158] shrink-0" />
              <span className="text-xs sm:text-sm font-medium text-[#FDF8E7] leading-snug">
                {feedbackMessage.text}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              aria-label="Close notification"
              className="text-[#CBD5E1] hover:text-white text-base leading-none cursor-pointer ml-2 p-1"
            >
              &times;
            </button>
          </div>
        )}

        {/* 1. Reception KPIs Dashboard (2-col mobile / 4-col desktop luxury grid) */}
        <section aria-labelledby="kpis-heading">
          <h2 id="kpis-heading" className="sr-only">
            Live Front Desk Key Performance Indicators
          </h2>
          <ReceptionKPIs
            stats={kpiStats}
            operationalDate={operationalDate}
            onFilterClick={(type, val) => {
              if (type === 'occupancy' || type === 'housekeeping') {
                setActiveMainTab('rooms');
              } else if (type === 'arrivals' || type === 'departures') {
                setActiveMainTab('reservations');
              } else if (type === 'financials') {
                setActiveMainTab('stays');
              }
            }}
          />
        </section>

        {/* 2. Clean 3-Segment Navigation Tabs ("The Seed" Luxury Pill Tabs) */}
        <div className="border-b border-[#E5D8B0] pb-2">
          <nav className="flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar" aria-label="Main Reception Views">
            {/* Tab 1: Rooms & Floor Operations */}
            <button
              type="button"
              onClick={() => setActiveMainTab('rooms')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeMainTab === 'rooms'
                  ? 'bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/40 shadow-xs font-bold'
                  : 'bg-white text-[#334155] border border-[#E5D8B0] hover:bg-white/5 hover:text-[#1E293B]'
              }`}
            >
              <Layers className="w-4 h-4 text-[#DFB76C]" />
              <span>Rooms &amp; Floor Operations</span>
              <span className="ml-1 px-2 py-0.5 rounded-full text-xs bg-[#DFB76C]/20 text-[#DFB76C] font-semibold">
                {store.rooms.length}
              </span>
            </button>

            {/* Tab 2: Reservations & Arrivals */}
            <button
              type="button"
              onClick={() => setActiveMainTab('reservations')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeMainTab === 'reservations'
                  ? 'bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/40 shadow-xs font-bold'
                  : 'bg-white text-[#334155] border border-[#E5D8B0] hover:bg-white/5 hover:text-[#1E293B]'
              }`}
            >
              <Calendar className="w-4 h-4 text-[#DFB76C]" />
              <span>Reservations &amp; Arrivals</span>
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                  activeMainTab === 'reservations'
                    ? 'bg-[#DFB76C]/20 text-[#DFB76C]'
                    : 'bg-[#FBF5DF] text-[#1E293B]'
                }`}
              >
                {currentReservations.length}
              </span>
            </button>

            {/* Tab 3: Active Stays & In-House Folios */}
            <button
              type="button"
              onClick={() => setActiveMainTab('stays')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeMainTab === 'stays'
                  ? 'bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/40 shadow-xs font-bold'
                  : 'bg-white text-[#334155] border border-[#E5D8B0] hover:bg-white/5 hover:text-[#1E293B]'
              }`}
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Active Stays &amp; In-House Folios</span>
              <span className="ml-1 px-2 py-0.5 rounded-full text-xs bg-emerald-500/20 text-emerald-300 font-bold">
                {activeStaysList.length}
              </span>
            </button>

            {/* Tab 4: Reservation History */}
            <button
              type="button"
              onClick={() => setActiveMainTab('history')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeMainTab === 'history'
                  ? 'bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/40 shadow-xs font-bold'
                  : 'bg-white text-[#334155] border border-[#E5D8B0] hover:bg-white/5 hover:text-[#1E293B]'
              }`}
            >
              <History className="w-4 h-4 text-[#DFB76C]" />
              <span>Reservation History</span>
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                  activeMainTab === 'history'
                    ? 'bg-[#DFB76C]/20 text-[#DFB76C]'
                    : 'bg-[#FBF5DF] text-[#1E293B]'
                }`}
              >
                {allReservationHistory.length}
              </span>
            </button>
          </nav>
        </div>

        {/* 3. Tab Workspace Content */}
        {activeMainTab === 'rooms' && (
          <RoomGrid
            rooms={store.rooms}
            activeStays={store.activeStays}
            reservations={allReservationHistory}
            auditLogs={[]}
            onUpdateHousekeeping={handleUpdateHousekeeping}
            onUpdateOccupancy={handleUpdateOccupancy}
            onInitiateCheckIn={handleStartCheckIn}
            onInitiateCheckOut={handleStartCheckOut}
            onEditStay={handleOpenEditStay}
            onInitiateWalkIn={handleStartWalkIn}
          />
        )}

        {activeMainTab === 'reservations' && (
          <ReservationsTable
            reservations={currentReservations}
            rooms={store.rooms}
            activeStays={store.activeStays}
            operationalDate={operationalDate}
            onUpdateReservation={handleUpdateReservation}
            onCancelReservation={handleCancelReservation}
            onRecordDeposit={handleRecordDeposit}
            onUpdatePayment={handleUpdatePayment}
            onReassignRoom={handleReassignRoom}
            onInitiateCheckIn={handleStartCheckIn}
            onEditActiveStay={handleOpenEditStayFromReservation}
          />
        )}

        {activeMainTab === 'stays' && (
          <div className="space-y-6">
            {/* Elevated Stay Roster Header with Live Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D8B0] shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] block">
                    Active Guests In-House
                  </span>
                  <span className="font-serif text-3xl font-bold text-[#1E293B]">
                    {staysSummaryMetrics.activeGuests}
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D8B0] shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] block">
                    Total Outstanding Folio Balance
                  </span>
                  <span className="font-serif text-3xl font-bold text-amber-800">
                    {formatCurrency(staysSummaryMetrics.totalOutstanding)}
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D8B0] shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] block">
                    Scheduled Departures Today
                  </span>
                  <span className="font-serif text-3xl font-bold text-[#1E293B]">
                    {staysSummaryMetrics.departuresToday}
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-800 border border-navy-200 flex items-center justify-center">
                  <LogOut className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Quick Action Top Bar */}
            <div className="p-4 sm:p-5 rounded-2xl border border-[#E5D8B0] bg-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-lg font-bold text-[#1E293B]">
                    In-House Guest Stays &amp; Digital Access Codes
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                    <Clock className="w-3 h-3" />
                    Auto Check-Out Active (12:00 PM)
                  </span>
                </div>
                <p className="text-xs text-[#475569] mt-0.5">
                  Edit dates, extend stays, switch rooms, adjust checkout time, or settle folios. Stays check out automatically at 12:00 PM on their checkout date unless extended.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleStartCheckOut()}
                leftIcon={<LogOut className="w-3.5 h-3.5" />}
                className="self-start sm:self-auto font-semibold"
              >
                Checkout Stay
              </Button>
            </div>

            {/* Mobile Active Stays Cards (< 768px — zero horizontal clipping) */}
            <div className="md:hidden space-y-3">
              {activeStaysList.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-[#E5D8B0] bg-white text-xs text-[#334155]">
                  No active in-house guests currently checked in.
                </div>
              ) : (
                activeStaysList.map((stay) => {
                  const folio = store.folios[stay.id];
                  const summary = calculateFolioSummary(folio);
                  const linkedRes = store.reservations.find((r) => r.id === stay.reservationId);
                  const isDueToday = stay.expectedCheckOutDate === operationalDate;
                  const isOverdue = stay.expectedCheckOutDate < operationalDate;
                  const outTimeLabel = formatCheckoutTime12h(stay.expectedCheckOutTime);

                  return (
                    <div
                      key={stay.id}
                      className="rounded-2xl border border-[#E5D8B0] bg-white p-4 shadow-sm space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E5D8B0]/60">
                        <div>
                          <span className="font-serif font-bold text-base text-[#1E293B] block">
                            Room {stay.roomNumber} · {stay.guestName}
                          </span>
                          <span className="font-mono text-[11px] text-[#475569]">
                            {linkedRes?.reference || stay.id}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyAccessCode(stay.accessCode)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#9E7D22] bg-[#D4AF37]/20 px-2 py-1 rounded-lg border border-[#D4AF37]/40 cursor-pointer shrink-0"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>{stay.accessCode}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[#FBF5DF]">
                        <div>
                          <span className="text-[10px] text-[#475569] block">Checked In</span>
                          <span className="font-semibold text-[#1E293B] block">
                            {formatDateTime(stay.checkInTime)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-[#475569] block">Auto Check-Out</span>
                          <span
                            className={`font-bold block ${
                              isOverdue
                                ? 'text-rose-700'
                                : isDueToday
                                ? 'text-amber-800'
                                : 'text-[#1E293B]'
                            }`}
                          >
                            {stay.expectedCheckOutDate} · {outTimeLabel}
                          </span>
                          {(isDueToday || isOverdue) && (
                            <span className={`text-[10px] font-bold ${isOverdue ? 'text-rose-700' : 'text-amber-700'}`}>
                              {isOverdue ? 'PAST CHECKOUT DATE' : 'DEPARTING TODAY'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[#475569]">Balance:</span>
                          <strong
                            className={`font-mono ${
                              summary.outstandingBalance > 0 ? 'text-amber-800' : 'text-emerald-700'
                            }`}
                          >
                            {formatCurrency(summary.outstandingBalance)}
                          </strong>
                        </div>
                        {linkedRes?.paymentTag && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gold-50 border border-gold-300 text-[10px] font-semibold text-[#1E293B]">
                            <Tag className="w-2.5 h-2.5 text-gold-700" />
                            {linkedRes.paymentTag}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5D8B0]/60">
                        <button
                          type="button"
                          onClick={() => handleOpenEditStay(stay)}
                          className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Edit / Extend</span>
                        </button>
                        {linkedRes && (
                          <button
                            type="button"
                            onClick={() => openQuickPaymentEditor(linkedRes)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] text-[#1E293B] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Tag className="w-3.5 h-3.5 text-gold-700" />
                            <span>Payment</span>
                          </button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleStartCheckOut(stay)}
                          className="min-h-[38px] px-3 text-xs font-semibold"
                        >
                          Check-Out
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop In-House Stays Table (>= 768px) */}
            <div className="hidden md:block rounded-2xl border border-[#E5D8B0] bg-white shadow-sm overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Room</TableHead>
                    <TableHead>Guest Name</TableHead>
                    <TableHead>Stay Reference</TableHead>
                    <TableHead>Checked In</TableHead>
                    <TableHead>Auto Check-Out</TableHead>
                    <TableHead>Digital Access Key</TableHead>
                    <TableHead>Outstanding Balance</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeStaysList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-12 text-center text-[#334155] text-sm">
                        No active in-house guests currently checked in.
                      </TableCell>
                    </TableRow>
                  ) : (
                    activeStaysList.map((stay) => {
                      const folio = store.folios[stay.id];
                      const summary = calculateFolioSummary(folio);
                      const linkedRes = store.reservations.find((r) => r.id === stay.reservationId);
                      const isDueToday = stay.expectedCheckOutDate === operationalDate;
                      const isOverdue = stay.expectedCheckOutDate < operationalDate;
                      const outTimeLabel = formatCheckoutTime12h(stay.expectedCheckOutTime);

                      return (
                        <TableRow key={stay.id} className="hover:bg-gold-50/30 transition-colors">
                          <TableCell className="font-serif font-bold text-base text-[#1E293B]">
                            Room {stay.roomNumber}
                          </TableCell>
                          <TableCell className="font-medium text-[#1E293B]">
                            <span>{stay.guestName}</span>
                            {linkedRes?.paymentTag && (
                              <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gold-50 border border-gold-300 text-[10px] font-semibold text-[#1E293B] block w-fit">
                                <Tag className="w-2.5 h-2.5 text-gold-700" />
                                {linkedRes.paymentTag}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-[#475569]">
                            {linkedRes?.reference || stay.id}
                          </TableCell>
                          <TableCell className="text-xs text-[#334155]">
                            {formatDateTime(stay.checkInTime)}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span
                              className={`font-semibold ${
                                isOverdue
                                  ? 'text-rose-700'
                                  : isDueToday
                                  ? 'text-amber-800'
                                  : 'text-charcoal-800'
                              }`}
                            >
                              {stay.expectedCheckOutDate}
                            </span>
                            <span className="block text-[10px] text-[#475569] font-medium">
                              Auto: {outTimeLabel}
                            </span>
                            {(isDueToday || isOverdue) && (
                              <span
                                className={`block text-[10px] font-bold ${
                                  isOverdue ? 'text-rose-700' : 'text-amber-700'
                                }`}
                              >
                                {isOverdue ? 'PAST CHECKOUT' : 'DEPARTING TODAY'}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {/* Copyable Access Code Pill */}
                            <button
                              type="button"
                              onClick={() => handleCopyAccessCode(stay.accessCode)}
                              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-[#9E7D22] bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 px-2.5 py-1 rounded-lg border border-[#D4AF37]/40 transition-colors cursor-pointer"
                              title="Click to copy access code"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                              <span>{stay.accessCode}</span>
                              {copiedStayCode === stay.accessCode ? (
                                <Check className="w-3 h-3 text-emerald-600 ml-0.5" />
                              ) : (
                                <Copy className="w-3 h-3 text-gold-600 ml-0.5" />
                              )}
                            </button>
                          </TableCell>
                          <TableCell>
                            <strong
                              className={`font-mono text-sm ${
                                summary.outstandingBalance > 0 ? 'text-amber-800 font-bold' : 'text-emerald-700 font-semibold'
                              }`}
                            >
                              {formatCurrency(summary.outstandingBalance)}
                            </strong>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditStay(stay)}
                                className="h-8 px-2.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                title="Edit dates, extend stay, move room, or update payment"
                              >
                                <Edit className="w-3 h-3" />
                                <span>Edit / Extend</span>
                              </button>
                              {linkedRes && (
                                <button
                                  type="button"
                                  onClick={() => openQuickPaymentEditor(linkedRes)}
                                  className="h-8 px-2.5 rounded-lg bg-[#FBF5DF] hover:bg-[#1E293B] text-[#1E293B] hover:text-[#E5C158] border border-[#E5D8B0] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Tag className="w-3 h-3" />
                                  <span>Payment</span>
                                </button>
                              )}
                              <Button
                                variant="navy"
                                size="sm"
                                onClick={() => handleStartCheckOut(stay)}
                                className="text-xs h-8 px-3 font-semibold"
                              >
                                Check-Out &rarr;
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
        {activeMainTab === 'history' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#1E293B] flex items-center gap-2">
                    <History className="w-4 h-4 text-gold-700" />
                    <span>Reservation History</span>
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Complete record of all past, completed, cancelled, and current bookings.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-gold-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Search ref, guest, phone, room..."
                    className="w-full min-h-[40px] pl-9 pr-8 py-1.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-xs text-[#1E293B] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                  {historySearch && (
                    <button
                      type="button"
                      onClick={() => setHistorySearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `All Bookings (${allReservationHistory.length})` },
                    {
                      id: 'past',
                      label: `Past Check-Out (${allReservationHistory.filter((r) => r.checkOutDate && r.checkOutDate < operationalDate).length})`,
                    },
                    {
                      id: 'checked_out',
                      label: `Checked Out (${allReservationHistory.filter((r) => r.status === 'checked_out').length})`,
                    },
                    {
                      id: 'cancelled',
                      label: `Cancelled (${allReservationHistory.filter((r) => r.status === 'cancelled').length})`,
                    },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setHistoryStatus(pill.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      historyStatus === pill.id
                        ? 'bg-[#1E293B] text-[#E5C158] border-[#1E293B]'
                        : 'bg-[#FDF8E7] text-[#334155] border-[#E5D8B0] hover:border-[#D4AF37]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5D8B0] bg-white shadow-sm overflow-hidden">
              {filteredReservationHistory.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#475569]">
                  No reservation history records match your filter.
                </div>
              ) : (
                <>
                  {/* Mobile History Cards */}
                  <div className="md:hidden divide-y divide-[#E5D8B0]/60">
                    {filteredReservationHistory.map((res) => (
                      <div key={res.id} className="p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#1E293B]">{res.reference}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#FBF5DF] border border-[#E5D8B0] text-[10px] font-semibold capitalize text-[#1E293B]">
                            {res.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1E293B]">{res.guestName}</span>
                          <span className="font-mono font-bold text-[#1E293B]">
                            {formatCurrency(res.totalAmount)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#475569]">
                          <span>
                            Room {res.roomNumber} · {res.roomCategory}
                          </span>
                          <span>
                            {res.checkInDate} &rarr; {res.checkOutDate}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E5D8B0]/60">
                          <div className="text-[11px] text-[#334155]">
                            Paid <strong className="text-emerald-700">{formatCurrency(res.depositPaid)}</strong>
                            {res.paymentTag ? ` · ${res.paymentTag}` : ''}
                          </div>
                          {res.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => openQuickPaymentEditor(res)}
                              className="px-2.5 py-1 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] text-[11px] font-semibold text-[#1E293B] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Tag className="w-3 h-3 text-gold-700" />
                              <span>Edit Payment</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop History Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-[#FDF8E7] border-b border-[#E5D8B0]">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="text-[#475569] text-[11px] uppercase tracking-wider">Ref</TableHead>
                          <TableHead className="text-[#475569] text-[11px] uppercase tracking-wider">Guest</TableHead>
                          <TableHead className="text-[#475569] text-[11px] uppercase tracking-wider">Room</TableHead>
                          <TableHead className="text-[#475569] text-[11px] uppercase tracking-wider">Stay Dates</TableHead>
                          <TableHead className="text-[#475569] text-[11px] uppercase tracking-wider">Payment &amp; Tag</TableHead>
                          <TableHead className="text-[#475569] text-[11px] uppercase tracking-wider">Status</TableHead>
                          <TableHead className="text-right text-[#475569] text-[11px] uppercase tracking-wider">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-[#E5D8B0]/60">
                        {filteredReservationHistory.map((res) => (
                          <TableRow key={res.id} className="hover:bg-[#FDF8E7]/60 transition-colors">
                            <TableCell className="font-mono font-bold text-xs text-[#1E293B]">
                              {res.reference}
                            </TableCell>
                            <TableCell>
                              <p className="font-semibold text-xs text-[#1E293B]">{res.guestName}</p>
                              <p className="text-[11px] text-[#475569]">{res.guestPhone}</p>
                            </TableCell>
                            <TableCell className="text-xs text-[#1E293B]">
                              Room {res.roomNumber}{' '}
                              <span className="text-[#475569]">({res.roomCategory})</span>
                            </TableCell>
                            <TableCell className="text-xs text-[#334155]">
                              {res.checkInDate} &rarr; {res.checkOutDate}
                            </TableCell>
                            <TableCell className="text-xs">
                              <div className="font-mono font-bold text-[#1E293B]">
                                {formatCurrency(res.depositPaid)}{' '}
                                <span className="font-normal text-[#475569]">/ {formatCurrency(res.totalAmount)}</span>
                              </div>
                              {res.paymentTag && (
                                <span className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gold-50 border border-gold-300 text-[10px] font-semibold text-[#1E293B]">
                                  <Tag className="w-2.5 h-2.5 text-gold-700" />
                                  {res.paymentTag}
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className="px-2.5 py-0.5 rounded-full bg-[#FBF5DF] border border-[#E5D8B0] text-[10px] font-semibold capitalize text-[#1E293B]">
                                {res.status.replace('_', ' ')}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              {res.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  onClick={() => openQuickPaymentEditor(res)}
                                  className="px-2.5 py-1 rounded-lg bg-[#FBF5DF] hover:bg-[#1E293B] text-[#1E293B] hover:text-[#E5C158] border border-[#E5D8B0] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Tag className="w-3 h-3" />
                                  <span>Edit Payment</span>
                                </button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <WalkInModal
        isOpen={isWalkInOpen}
        onClose={() => setIsWalkInOpen(false)}
        initialRoom={contextualRoom}
        rooms={store.rooms}
        reservations={store.reservations}
        activeStays={store.activeStays}
        operationalDate={operationalDate}
        onConfirmWalkIn={handleConfirmWalkIn}
        onUpdateHousekeeping={handleUpdateHousekeeping}
      />

      <CheckInModal
        isOpen={isCheckInOpen}
        onClose={() => setIsCheckInOpen(false)}
        initialReservation={contextualReservation}
        initialRoom={contextualRoom}
        reservations={currentReservations}
        rooms={store.rooms}
        activeStays={store.activeStays}
        operationalDate={operationalDate}
        onConfirmCheckIn={handleConfirmCheckIn}
        onUpdateReservation={handleUpdateReservation}
        onUpdateHousekeeping={handleUpdateHousekeeping}
      />

      <EditActiveStayModal
        isOpen={!!editingStay}
        onClose={() => setEditingStay(null)}
        stay={editingStay}
        reservation={
          editingStay
            ? store.reservations.find((r) => r.id === editingStay.reservationId) || null
            : null
        }
        rooms={store.rooms}
        reservations={store.reservations}
        activeStays={store.activeStays}
        onSaveStay={handleSaveActiveStay}
        onUndoCheckIn={handleUndoCheckIn}
      />

      <CheckOutModal
        isOpen={isCheckOutOpen}
        onClose={() => setIsCheckOutOpen(false)}
        initialStay={contextualStay}
        activeStays={store.activeStays}
        folios={store.folios}
        onConfirmCheckOut={handleConfirmCheckOut}
      />

      {paymentEditRes && (
        <Modal
          isOpen={!!paymentEditRes}
          onClose={() => setPaymentEditRes(null)}
          title={`Tag & Edit Payment: ${paymentEditRes.guestName}`}
          description={`${paymentEditRes.reference} · Room ${paymentEditRes.roomNumber} (${paymentEditRes.roomCategory})`}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setPaymentEditRes(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  handleUpdatePayment(paymentEditRes.id, {
                    depositPaid: paymentEditAmount,
                    paymentStatus: paymentEditStatus,
                    paymentMethod: paymentEditMethod,
                    paymentTag: paymentEditTag,
                  });
                  setPaymentEditRes(null);
                }}
              >
                Save Payment Tag
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] text-xs space-y-1">
              <div className="flex justify-between">
                <span>Total Room Amount:</span>
                <strong>{formatCurrency(paymentEditRes.totalAmount)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Balance Remaining:</span>
                <strong className={paymentEditRes.totalAmount - paymentEditAmount <= 0 ? 'text-emerald-700' : 'text-amber-800'}>
                  {formatCurrency(Math.max(0, paymentEditRes.totalAmount - paymentEditAmount))}
                </strong>
              </div>
            </div>

            <div className="space-y-1.5">
              <Input
                label="Total Amount Paid by Customer (₦)"
                type="number"
                min={0}
                placeholder="0"
                value={paymentEditAmountInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  const cleaned = raw === '' ? '' : raw.replace(/^0+(?=\d)/, '');
                  setPaymentEditAmountInput(cleaned);
                  const v = cleaned === '' ? 0 : Math.max(0, parseFloat(cleaned) || 0);
                  if (v >= paymentEditRes.totalAmount && paymentEditRes.totalAmount > 0) {
                    setPaymentEditStatus('paid');
                  } else if (v > 0) {
                    setPaymentEditStatus('partially_paid');
                  } else {
                    setPaymentEditStatus('pending');
                  }
                }}
              />
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentEditAmountInput(String(paymentEditRes.totalAmount));
                    setPaymentEditStatus('paid');
                  }}
                  className="px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer"
                >
                  Mark Paid in Full ({formatCurrency(paymentEditRes.totalAmount)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentEditAmountInput('');
                    setPaymentEditStatus('pending');
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#FBF5DF] hover:bg-ivory-200 border border-[#E5D8B0] text-[#334155] text-[11px] font-semibold cursor-pointer"
                >
                  Set ₦0 (Unpaid)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Payment Status"
                value={paymentEditStatus}
                onChange={(e) => setPaymentEditStatus(e.target.value as PaymentStatus)}
                options={[
                  { value: 'paid', label: 'Paid in Full' },
                  { value: 'partially_paid', label: 'Partially Paid' },
                  { value: 'pending', label: 'Pending / Unpaid' },
                  { value: 'refunded', label: 'Refunded' },
                ]}
              />
              <Select
                label="Payment Method"
                value={paymentEditMethod}
                onChange={(e) => setPaymentEditMethod(e.target.value as PaymentMethod)}
                options={[
                  { value: 'bank_transfer', label: 'Bank Transfer (Moniepoint)' },
                  { value: 'credit_card', label: 'POS / Card' },
                  { value: 'cash', label: 'Cash' },
                  { value: 'online', label: 'Online Transfer' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Input
                label="Customer Payment Tag / Receipt Note"
                placeholder="e.g. Moniepoint Ref #8821, POS Receipt, Cash at Desk..."
                value={paymentEditTag}
                onChange={(e) => setPaymentEditTag(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Moniepoint Transfer',
                  'POS Terminal',
                  'Cash Paid',
                  'Balance Pending',
                  'Company Billed',
                  'Complimentary',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPaymentEditTag(preset)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                      paymentEditTag === preset
                        ? 'bg-[#1E293B] text-[#E5C158] border-[#1E293B]'
                        : 'bg-[#FDF8E7] text-[#334155] border-[#E5D8B0] hover:border-[#D4AF37]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
