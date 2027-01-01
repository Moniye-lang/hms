'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit,
  Calendar,
  Clock,
  BedDouble,
  Tag,
  Plus,
  AlertCircle,
  RotateCcw,
  CheckCircle2,
  UserX,
} from 'lucide-react';
import type {
  ActiveStayUpdatePayload,
  PaymentMethod,
  PaymentStatus,
  Reservation,
  Room,
  Stay,
} from '@/store/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatCurrency } from '@/lib/formatters';
import {
  DEFAULT_CHECKOUT_TIME,
  addDays,
  calculateNights,
  formatCheckoutTime12h,
  getNextDayDateString,
  normalizeCheckoutTime,
} from '@/lib/dateUtils';
import { isRoomAvailableForDates } from './receptionUtils';

const CHECKOUT_TIME_OPTIONS = [
  { value: '12:00', label: '12:00 PM (Standard Auto Check-Out)' },
  { value: '13:00', label: '1:00 PM (Late Check-Out)' },
  { value: '14:00', label: '2:00 PM (Late Check-Out)' },
  { value: '15:00', label: '3:00 PM (Late Check-Out)' },
  { value: '16:00', label: '4:00 PM (Late Check-Out)' },
  { value: '18:00', label: '6:00 PM (Evening Check-Out)' },
];

const PAYMENT_TAG_PRESETS = [
  'Moniepoint Transfer',
  'POS Terminal',
  'Cash Paid',
  'Extended Stay Paid',
  'Balance Pending',
  'Company Billed',
];

interface EditActiveStayModalProps {
  isOpen: boolean;
  onClose: () => void;
  stay: Stay | null;
  reservation?: Reservation | null;
  rooms: Room[];
  reservations: Reservation[];
  activeStays: Stay[];
  onSaveStay: (stayId: string, updates: ActiveStayUpdatePayload) => void;
  onUndoCheckIn?: (stayId: string, mode: 'revert_confirmed' | 'cancel_booking') => void;
}

export const EditActiveStayModal: React.FC<EditActiveStayModalProps> = ({
  isOpen,
  onClose,
  stay,
  reservation,
  rooms,
  reservations,
  activeStays,
  onSaveStay,
  onUndoCheckIn,
}) => {
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [numberOfGuests, setNumberOfGuests] = useState(1);
  const [specialRequests, setSpecialRequests] = useState('');

  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [checkOutTime, setCheckOutTime] = useState(DEFAULT_CHECKOUT_TIME);
  const [roomId, setRoomId] = useState('');

  const [depositInput, setDepositInput] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('pending');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [paymentTag, setPaymentTag] = useState('');

  const [showExtraCharge, setShowExtraCharge] = useState(false);
  const [extraChargeDesc, setExtraChargeDesc] = useState('');
  const [extraChargeAmountInput, setExtraChargeAmountInput] = useState('');
  const [extraChargeDept, setExtraChargeDept] = useState<'front_desk' | 'restaurant' | 'lounge' | 'accommodation'>('front_desk');

  const [confirmUndoMode, setConfirmUndoMode] = useState<'revert_confirmed' | 'cancel_booking' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !stay) return;
    setError('');
    setConfirmUndoMode(null);
    setShowExtraCharge(false);
    setExtraChargeDesc('');
    setExtraChargeAmountInput('');
    setExtraChargeDept('front_desk');

    const cin = reservation?.checkInDate || stay.checkInTime.slice(0, 10);
    const cout =
      stay.expectedCheckOutDate || reservation?.checkOutDate || getNextDayDateString(cin);

    setGuestName(reservation?.guestName || stay.guestName);
    setGuestPhone(reservation?.guestPhone || '');
    setGuestEmail(reservation?.guestEmail || '');
    setNumberOfGuests(reservation?.numberOfGuests || 1);
    setSpecialRequests(reservation?.specialRequests || '');

    setCheckInDate(cin);
    setCheckOutDate(cout > cin ? cout : getNextDayDateString(cin));
    setCheckOutTime(
      normalizeCheckoutTime(stay.expectedCheckOutTime || reservation?.expectedCheckOutTime)
    );
    setRoomId(stay.roomId);

    const paid = Math.max(0, Number(reservation?.depositPaid) || 0);
    setDepositInput(paid > 0 ? String(paid) : '');
    setPaymentStatus(reservation?.paymentStatus || 'pending');
    setPaymentMethod(reservation?.paymentMethod || 'bank_transfer');
    setPaymentTag(reservation?.paymentTag || '');
  }, [isOpen, stay, reservation]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === roomId) || rooms.find((r) => r.id === stay?.roomId),
    [rooms, roomId, stay?.roomId]
  );

  const nights = useMemo(() => calculateNights(checkInDate, checkOutDate), [checkInDate, checkOutDate]);

  const computedRoomTotal = useMemo(() => {
    const rate = selectedRoom?.nightlyRate || 40500;
    return rate * nights;
  }, [selectedRoom, nights]);

  const depositPaid = useMemo(() => {
    const n = parseFloat(depositInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [depositInput]);

  const extraChargeAmount = useMemo(() => {
    const n = parseFloat(extraChargeAmountInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [extraChargeAmountInput]);

  // Keep payment status automatically synced when user edits paid amount or extends stay
  const syncPaymentStatusForTotals = (paidVal: number, totalVal: number) => {
    if (paidVal >= totalVal && totalVal > 0) {
      setPaymentStatus('paid');
    } else if (paidVal > 0) {
      setPaymentStatus('partially_paid');
    } else {
      setPaymentStatus('pending');
    }
  };

  const handleExtendNights = (extraNights: number) => {
    const baseOut = checkOutDate > checkInDate ? checkOutDate : getNextDayDateString(checkInDate);
    const nextOut = addDays(baseOut, extraNights);
    setCheckOutDate(nextOut);
    const nextNights = calculateNights(checkInDate, nextOut);
    const nextTotal = (selectedRoom?.nightlyRate || 40500) * nextNights;
    syncPaymentStatusForTotals(depositPaid, nextTotal);
  };

  const handleCheckInDateChange = (val: string) => {
    setCheckInDate(val);
    if (val >= checkOutDate) {
      const nextOut = getNextDayDateString(val);
      setCheckOutDate(nextOut);
      const nextTotal = (selectedRoom?.nightlyRate || 40500) * calculateNights(val, nextOut);
      syncPaymentStatusForTotals(depositPaid, nextTotal);
    } else {
      const nextTotal = (selectedRoom?.nightlyRate || 40500) * calculateNights(val, checkOutDate);
      syncPaymentStatusForTotals(depositPaid, nextTotal);
    }
  };

  const handleCheckOutDateChange = (val: string) => {
    setCheckOutDate(val);
    if (val > checkInDate) {
      const nextTotal = (selectedRoom?.nightlyRate || 40500) * calculateNights(checkInDate, val);
      syncPaymentStatusForTotals(depositPaid, nextTotal);
    }
  };

  const eligibleRooms = useMemo(() => {
    if (!stay) return [];
    return rooms.filter(
      (r) =>
        r.id === stay.roomId ||
        (r.occupancyStatus !== 'OUT_OF_SERVICE' &&
          isRoomAvailableForDates(
            r.id,
            checkInDate,
            checkOutDate,
            reservations,
            activeStays,
            rooms,
            reservation?.id
          ))
    );
  }, [rooms, stay, checkInDate, checkOutDate, reservations, activeStays, reservation?.id]);

  if (!stay) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!guestName.trim()) {
      setError('Guest full name is required.');
      return;
    }
    if (!checkInDate || !checkOutDate || checkOutDate <= checkInDate) {
      setError('Check-out date must be strictly after check-in date.');
      return;
    }

    if (roomId !== stay.roomId) {
      const roomOk = isRoomAvailableForDates(
        roomId,
        checkInDate,
        checkOutDate,
        reservations,
        activeStays,
        rooms,
        reservation?.id
      );
      if (!roomOk) {
        setError('Selected room is unavailable for these dates.');
        return;
      }
    }

    try {
      onSaveStay(stay.id, {
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: guestEmail.trim(),
        numberOfGuests,
        specialRequests: specialRequests.trim(),
        roomId,
        checkInDate,
        checkOutDate,
        expectedCheckOutTime: checkOutTime,
        depositPaid,
        paymentStatus,
        paymentMethod,
        paymentTag: paymentTag.trim(),
        extraCharge:
          showExtraCharge && extraChargeDesc.trim() && extraChargeAmount > 0
            ? {
                description: extraChargeDesc.trim(),
                amount: extraChargeAmount,
                department: extraChargeDept,
              }
            : undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update stay.');
    }
  };

  const prevTotal = reservation?.totalAmount ?? computedRoomTotal;
  const totalDiff = computedRoomTotal - prevTotal;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <Edit className="w-5 h-5 text-gold-600" />
          <span>Edit &amp; Extend Check-In Stay</span>
        </div>
      }
      description={`${reservation?.reference || stay.id} · Room ${stay.roomNumber} · Key ${stay.accessCode}`}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-left">
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Extend Stay & Auto Check-Out Time */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-gold-700" />
              <span>Stay Dates &amp; Automatic Check-Out Time</span>
            </h4>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => handleExtendNights(n)}
                  className="px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-[11px] font-bold transition-colors cursor-pointer"
                >
                  +{n} Night{n > 1 ? 's' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Check-In Date"
              type="date"
              value={checkInDate}
              onChange={(e) => handleCheckInDateChange(e.target.value)}
              required
            />
            <Input
              label="Check-Out Date"
              type="date"
              min={getNextDayDateString(checkInDate)}
              value={checkOutDate}
              onChange={(e) => handleCheckOutDateChange(e.target.value)}
              required
            />
            <Select
              label="Auto Check-Out Time"
              value={checkOutTime}
              onChange={(e) => setCheckOutTime(e.target.value)}
              options={CHECKOUT_TIME_OPTIONS}
            />
          </div>

          <div className="p-3 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#334155]">
              <Clock className="w-3.5 h-3.5 text-gold-700 shrink-0" />
              <span>
                <strong>{nights}</strong> night{nights > 1 ? 's' : ''} &middot; Auto check-out on{' '}
                <strong>{checkOutDate}</strong> at <strong>{formatCheckoutTime12h(checkOutTime)}</strong>
              </span>
            </div>
            <div className="font-mono font-bold text-[#1E293B]">
              Room Total: {formatCurrency(computedRoomTotal)}
              {totalDiff !== 0 && (
                <span className={`ml-1.5 text-[11px] ${totalDiff > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                  ({totalDiff > 0 ? '+' : ''}{formatCurrency(totalDiff)})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 2. Room Assignment (Move Room) */}
        <div className="space-y-2 pt-3 border-t border-[#E5D8B0]/60">
          <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B] flex items-center gap-1.5">
            <BedDouble className="w-3.5 h-3.5 text-gold-700" />
            <span>Room Assignment (Move / Upgrade / Switch)</span>
          </h4>
          <Select
            label="Assigned Room"
            value={roomId}
            onChange={(e) => {
              const nextRoomId = e.target.value;
              setRoomId(nextRoomId);
              const nextRm = rooms.find((r) => r.id === nextRoomId);
              if (nextRm) {
                syncPaymentStatusForTotals(depositPaid, nextRm.nightlyRate * nights);
              }
            }}
            options={eligibleRooms.map((r) => ({
              value: r.id,
              label: `Room ${r.roomNumber} — ${r.category} (${formatCurrency(r.nightlyRate)}/night)${
                r.id === stay.roomId ? ' (Current Room)' : ` · ${r.housekeepingStatus}`
              }`,
            }))}
          />
          {roomId !== stay.roomId && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
              Moving guest from Room <strong>{stay.roomNumber}</strong> to Room{' '}
              <strong>{selectedRoom?.roomNumber}</strong> will mark Room {stay.roomNumber} Available
              (Dirty for housekeeping) and update the room rate automatically.
            </p>
          )}
        </div>

        {/* 3. Guest Details */}
        <div className="space-y-3 pt-3 border-t border-[#E5D8B0]/60">
          <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B]">
            Guest Details
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Guest Full Name *"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              required
            />
            <Input
              label="Phone Number"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="+234..."
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Email (Optional)"
              type="email"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              placeholder="Optional"
            />
            <Select
              label="Guests"
              value={String(numberOfGuests)}
              onChange={(e) => setNumberOfGuests(parseInt(e.target.value, 10) || 1)}
              options={[
                { value: '1', label: '1 Guest' },
                { value: '2', label: '2 Guests' },
                { value: '3', label: '3 Guests' },
                { value: '4', label: '4 Guests' },
              ]}
            />
            <Input
              label="Notes / Special Requests"
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              placeholder="ID, late checkout note..."
            />
          </div>
        </div>

        {/* 4. Payment & Customer Tag */}
        <div className="space-y-3 pt-3 border-t border-[#E5D8B0]/60">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-gold-700" />
              <span>Payment &amp; Customer Tag</span>
            </h4>
            <span className="text-xs text-[#475569]">
              Balance:{' '}
              <strong
                className={
                  computedRoomTotal - depositPaid <= 0 ? 'text-emerald-700' : 'text-amber-800'
                }
              >
                {formatCurrency(Math.max(0, computedRoomTotal - depositPaid))}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Input
                label="Total Paid (₦)"
                type="number"
                min={0}
                placeholder="0"
                value={depositInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  const cleaned = raw === '' ? '' : raw.replace(/^0+(?=\d)/, '');
                  setDepositInput(cleaned);
                  const val = cleaned === '' ? 0 : Math.max(0, parseFloat(cleaned) || 0);
                  syncPaymentStatusForTotals(val, computedRoomTotal);
                }}
              />
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDepositInput(String(computedRoomTotal));
                    setPaymentStatus('paid');
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-bold cursor-pointer"
                >
                  Paid Full
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDepositInput('');
                    setPaymentStatus('pending');
                  }}
                  className="px-2 py-0.5 rounded bg-[#FBF5DF] border border-[#E5D8B0] text-[#334155] text-[10px] font-semibold cursor-pointer"
                >
                  ₦0
                </button>
              </div>
            </div>

            <Select
              label="Payment Status"
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              options={[
                { value: 'paid', label: 'Paid in Full' },
                { value: 'partially_paid', label: 'Partially Paid' },
                { value: 'pending', label: 'Pending / Unpaid' },
                { value: 'refunded', label: 'Refunded' },
              ]}
            />

            <Select
              label="Payment Method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              options={[
                { value: 'bank_transfer', label: 'Bank Transfer (Moniepoint)' },
                { value: 'credit_card', label: 'POS / Card' },
                { value: 'cash', label: 'Cash' },
                { value: 'online', label: 'Online' },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <Input
              label="Payment Tag / Reference"
              value={paymentTag}
              onChange={(e) => setPaymentTag(e.target.value)}
              placeholder="e.g. Moniepoint Ref, Extended 1 night cash..."
            />
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_TAG_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPaymentTag(preset)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                    paymentTag === preset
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

        {/* 5. Optional Quick Add Charge to Folio */}
        <div className="pt-2 border-t border-[#E5D8B0]/60">
          <button
            type="button"
            onClick={() => setShowExtraCharge((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-700 hover:text-[#1E293B] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showExtraCharge ? 'Hide Extra Folio Charge' : 'Add Extra Charge to Folio (Late Fee / Extra Bed / Service)'}</span>
          </button>

          {showExtraCharge && (
            <div className="mt-3 p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Charge Description"
                placeholder="e.g. Late check-out fee / Extra bed"
                value={extraChargeDesc}
                onChange={(e) => setExtraChargeDesc(e.target.value)}
              />
              <Input
                label="Amount (₦)"
                type="number"
                min={0}
                placeholder="0"
                value={extraChargeAmountInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setExtraChargeAmountInput(raw === '' ? '' : raw.replace(/^0+(?=\d)/, ''));
                }}
              />
              <Select
                label="Department"
                value={extraChargeDept}
                onChange={(e) =>
                  setExtraChargeDept(
                    e.target.value as 'front_desk' | 'restaurant' | 'lounge' | 'accommodation'
                  )
                }
                options={[
                  { value: 'front_desk', label: 'Front Desk' },
                  { value: 'restaurant', label: 'Restaurant' },
                  { value: 'lounge', label: 'Lounge / Bar' },
                  { value: 'accommodation', label: 'Accommodation' },
                ]}
              />
            </div>
          )}
        </div>

        {/* 6. Reverse / Cancel Check-In */}
        {onUndoCheckIn && (
          <div className="pt-3 border-t border-[#E5D8B0]/60 space-y-2">
            {confirmUndoMode ? (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-rose-900">
                <span>
                  {confirmUndoMode === 'revert_confirmed'
                    ? `Revert Room ${stay.roomNumber} check-in back to Confirmed (Reserved)?`
                    : `Cancel active stay for ${stay.guestName} and release Room ${stay.roomNumber} to Available?`}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onUndoCheckIn(stay.id, confirmUndoMode);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                  >
                    Yes, Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmUndoMode(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-800 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setConfirmUndoMode('revert_confirmed')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] hover:bg-amber-50 text-[#334155] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Undo Check-In (Back to Confirmed)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmUndoMode('cancel_booking')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                >
                  <UserX className="w-3 h-3" />
                  <span>Cancel Stay &amp; Free Room</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5D8B0]/60">
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" className="px-5 font-semibold inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Save Stay Changes</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};
