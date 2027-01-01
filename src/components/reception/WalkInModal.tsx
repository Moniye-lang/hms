'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  DEFAULT_CHECKOUT_TIME,
  calculateNights,
  getCheckoutDeadlineMs,
  getNextDayDateString,
  getTodayDateString,
} from '@/lib/dateUtils';
import {
  UserCheck,
  Calendar,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  KeyRound,
  ShieldCheck,
  Printer,
  Sparkles,
  ArrowRight,
  Building,
} from 'lucide-react';
import type {
  Room,
  Reservation,
  Stay,
  PaymentMethod,
  RoomCategory,
  HousekeepingStatus,
} from '@/store/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, getHousekeepingBadgeVariant } from '@/lib/formatters';
import { isRoomAvailableForDates } from './receptionUtils';

interface WalkInModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRoom?: Room | null;
  rooms: Room[];
  reservations: Reservation[];
  activeStays: Stay[];
  operationalDate?: string;
  onConfirmWalkIn: (
    data: Omit<Reservation, 'id' | 'createdAt'>,
    checkInImmediately: boolean
  ) => { reservation: Reservation; stay?: Stay; accessCode?: string };
  onUpdateHousekeeping?: (roomId: string, status: HousekeepingStatus) => void;
}

export const WalkInModal: React.FC<WalkInModalProps> = ({
  isOpen,
  onClose,
  initialRoom,
  rooms,
  reservations,
  activeStays,
  operationalDate = getTodayDateString(),
  onConfirmWalkIn,
  onUpdateHousekeeping,
}) => {
  // Guest Details
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [idDocument, setIdDocument] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  // Dates & Guests (always computed with timezone-safe noon-UTC math so dates never slip backward)
  const [checkInDate, setCheckInDate] = useState(() => {
    const liveToday = getTodayDateString();
    return operationalDate && operationalDate >= liveToday ? operationalDate : liveToday;
  });
  const [checkOutDate, setCheckOutDate] = useState(() => {
    const liveToday = getTodayDateString();
    const cin = operationalDate && operationalDate >= liveToday ? operationalDate : liveToday;
    return getNextDayDateString(cin);
  });
  const [checkOutTime, setCheckOutTime] = useState(DEFAULT_CHECKOUT_TIME);
  const [numberOfGuests, setNumberOfGuests] = useState(1);

  const handleCheckInDateChange = (val: string) => {
    setCheckInDate(val);
    if (val >= checkOutDate) {
      setCheckOutDate(getNextDayDateString(val));
    }
  };

  // Selected Room
  const [selectedRoomId, setSelectedRoomId] = useState<string>(initialRoom?.id || '');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Payment & Immediate Check-in (string input so leading 0 can always be deleted cleanly)
  const [depositAmountInput, setDepositAmountInput] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [paymentTag, setPaymentTag] = useState<string>('');
  const [checkInImmediately, setCheckInImmediately] = useState<boolean>(true);

  const depositAmount = useMemo(() => {
    const parsed = parseFloat(depositAmountInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [depositAmountInput]);

  // State
  const [error, setError] = useState<string>('');
  const [successResult, setSuccessResult] = useState<{
    reservation: Reservation;
    stay?: Stay;
    accessCode?: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const resetForm = () => {
    const liveToday = getTodayDateString();
    const effectiveCheckIn =
      operationalDate && operationalDate >= liveToday ? operationalDate : liveToday;
    setGuestName('');
    setGuestEmail('');
    setGuestPhone('');
    setIdDocument('');
    setSpecialRequests('');
    setNumberOfGuests(1);
    setCategoryFilter('ALL');
    setSelectedRoomId(initialRoom?.id || '');
    setDepositAmountInput('');
    setPaymentMethod('bank_transfer');
    setPaymentTag('');
    setCheckInImmediately(true);
    setError('');
    setSuccessResult(null);
    setCopiedCode(false);
    setCheckInDate(effectiveCheckIn);
    setCheckOutDate(getNextDayDateString(effectiveCheckIn));
    setCheckOutTime(DEFAULT_CHECKOUT_TIME);
  };

  // Reset every field cleanly whenever the modal opens
  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, operationalDate, initialRoom?.id]);

  // Dynamically compute available rooms for selected dates (STRICT COLLISION PREVENTION)
  const availableRooms = useMemo(() => {
    if (!checkInDate || !checkOutDate || checkInDate >= checkOutDate) {
      return [];
    }

    return rooms.filter((room) =>
      isRoomAvailableForDates(
        room.id,
        checkInDate,
        checkOutDate,
        reservations,
        activeStays,
        rooms
      )
    );
  }, [rooms, checkInDate, checkOutDate, reservations, activeStays]);

  // Filter available rooms by category
  const filteredAvailableRooms = useMemo(() => {
    if (categoryFilter === 'ALL') return availableRooms;
    return availableRooms.filter((r) => r.category === categoryFilter);
  }, [availableRooms, categoryFilter]);

  // Selected Room Details
  const selectedRoom = useMemo(() => {
    return rooms.find((r) => r.id === selectedRoomId);
  }, [rooms, selectedRoomId]);

  // If currently selected room is not in availableRooms, auto-select first available
  useEffect(() => {
    if (availableRooms.length > 0) {
      const stillValid = availableRooms.some((r) => r.id === selectedRoomId);
      if (!stillValid) {
        setSelectedRoomId(availableRooms[0].id);
      }
    } else {
      setSelectedRoomId('');
    }
  }, [availableRooms, selectedRoomId]);

  // Financial Calculations (timezone-safe noon-UTC night count)
  const nights = useMemo(
    () => calculateNights(checkInDate, checkOutDate),
    [checkInDate, checkOutDate]
  );

  const totalAccommodationAmount = useMemo(() => {
    if (!selectedRoom) return 0;
    return selectedRoom.nightlyRate * nights;
  }, [selectedRoom, nights]);

  // Form Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!guestName.trim()) {
      setError('Guest full name is required.');
      return;
    }
    if (!guestPhone.trim()) {
      setError('Guest contact phone number is required.');
      return;
    }
    if (checkInDate >= checkOutDate) {
      setError('Check-out date must be strictly after check-in date.');
      return;
    }
    if (checkInImmediately && getCheckoutDeadlineMs(checkOutDate, checkOutTime) <= Date.now()) {
      setError(
        `Check-out date & time (${checkOutDate}) has already passed. Set Check-Out to ${getNextDayDateString(getTodayDateString())} or later.`
      );
      return;
    }
    if (!selectedRoom) {
      setError('Please select an available room from the list.');
      return;
    }

    // Verify room collision once more
    const isAvail = isRoomAvailableForDates(
      selectedRoom.id,
      checkInDate,
      checkOutDate,
      reservations,
      activeStays,
      rooms
    );

    if (!isAvail) {
      setError(`Room ${selectedRoom.roomNumber} is no longer available for the selected dates.`);
      return;
    }

    const reference = `RES-WALKIN-${Date.now().toString().slice(-5)}`;
    const guestId = `guest-walkin-${Date.now()}`;
    const paid = Math.min(totalAccommodationAmount, Math.max(0, depositAmount));

    const reservationData: Omit<Reservation, 'id' | 'createdAt'> = {
      reference,
      guestId,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim(),
      guestPhone: guestPhone.trim(),
      roomId: selectedRoom.id,
      roomNumber: selectedRoom.roomNumber,
      roomCategory: selectedRoom.category,
      checkInDate,
      checkOutDate,
      expectedCheckOutTime: checkOutTime,
      numberOfGuests,
      totalAmount: totalAccommodationAmount,
      depositPaid: paid,
      paymentStatus: paid >= totalAccommodationAmount ? 'paid' : paid > 0 ? 'partially_paid' : 'pending',
      paymentMethod,
      paymentTag: paymentTag.trim() || undefined,
      status: 'confirmed',
      bookingSource: 'front_desk_walkin',
      specialRequests: [idDocument ? `ID/Doc: ${idDocument}` : '', specialRequests].filter(Boolean).join(' | '),
    };

    try {
      const result = onConfirmWalkIn(reservationData, checkInImmediately);
      setSuccessResult(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to complete walk-in reservation.');
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-gold-600" />
          <span>Front Desk Walk-In Reservation</span>
        </div>
      }
      description="Create an unscheduled front desk booking and check in the guest immediately."
      maxWidth="xl"
    >
      {successResult ? (
        /* Success Screen */
        <div className="space-y-6 py-2 text-center animate-in fade-in zoom-in-95">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h3 className="font-serif text-xl font-bold text-[#1E293B]">
              Walk-In Booking Confirmed!
            </h3>
            <p className="text-xs text-[#475569] mt-1">
              Reservation <strong>{successResult.reservation.reference}</strong> has been created for{' '}
              <strong>{successResult.reservation.guestName}</strong> in Room{' '}
              <strong>{successResult.reservation.roomNumber}</strong>.
            </p>
          </div>

          {/* Luxury Access Code Card */}
          {successResult.accessCode && (
            <div className="max-w-md mx-auto p-6 rounded-2xl bg-gradient-to-br from-[#101C33] via-[#121212] to-[#0A0A0A] text-white shadow-luxury-lg border border-[#D4AF37]/50 text-left space-y-3">
              <div className="flex items-center justify-between text-xs text-[#D4AF37]">
                <span className="font-serif tracking-widest uppercase font-semibold">Paramount Place</span>
                <span className="bg-[#D4AF37]/20 text-[#D4AF37] px-2.5 py-0.5 rounded text-[11px] font-bold">
                  ACTIVE STAY
                </span>
              </div>

              <div>
                <span className="text-[11px] uppercase tracking-wider text-ivory-400">
                  Digital Room Access Key
                </span>
                <div className="flex items-center justify-between mt-1">
                  <span className="font-mono text-3xl font-bold tracking-widest text-[#D4AF37]">
                    {successResult.accessCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(successResult.accessCode!)}
                    className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl text-[#D4AF37] transition-colors cursor-pointer"
                    title="Copy Key Code"
                  >
                    {copiedCode ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E5D8B0] flex justify-between text-xs text-ivory-300">
                <span>Room {successResult.reservation.roomNumber}</span>
                <span>Checkout: {successResult.reservation.checkOutDate}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Button variant="outline" type="button" onClick={resetForm} className="px-5 font-semibold">
              Book Another Walk-In
            </Button>
            <Button variant="primary" type="button" onClick={onClose} className="px-6 font-semibold">
              Done &amp; Return to Desk
            </Button>
          </div>
        </div>
      ) : (
        /* Walk-In Form with eliminated nested scrolling traps */
        <form onSubmit={handleSubmit} className="space-y-5 text-left">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Guest Information */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#DFB76C] text-[#0A0A0A] font-bold text-xs inline-flex items-center justify-center shrink-0">1</span>
              <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B]">
                Guest Information
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Full Name *"
                placeholder="e.g. Marcus Brody"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                required
              />
              <Input
                label="Email Address (Optional)"
                type="email"
                placeholder="Optional (for checkout thank-you email)"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
              />
              <Input
                label="Phone Number *"
                placeholder="+234 803 123 4567"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="ID / Passport / Document Ref"
                placeholder="Passport / State ID #"
                value={idDocument}
                onChange={(e) => setIdDocument(e.target.value)}
              />
              <Input
                label="Special Requests / Preferences"
                placeholder="e.g. Quiet room, high floor"
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
              />
            </div>
          </div>

          {/* Section 2: Stay Schedule */}
          <div className="space-y-3 pt-3 border-t border-[#E5D8B0]/60">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#DFB76C] text-[#0A0A0A] font-bold text-xs inline-flex items-center justify-center shrink-0">2</span>
              <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B]">
                Stay Dates &amp; Occupancy
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Input
                label="Check-In Date *"
                type="date"
                min={getTodayDateString()}
                value={checkInDate}
                onChange={(e) => handleCheckInDateChange(e.target.value)}
                required
              />
              <Input
                label="Check-Out Date *"
                type="date"
                min={getNextDayDateString(checkInDate)}
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                required
              />
              <Select
                label="Auto Check-Out Time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                options={[
                  { value: '12:00', label: '12:00 PM (Standard)' },
                  { value: '13:00', label: '1:00 PM (Late)' },
                  { value: '14:00', label: '2:00 PM (Late)' },
                  { value: '15:00', label: '3:00 PM (Late)' },
                  { value: '16:00', label: '4:00 PM (Late)' },
                  { value: '18:00', label: '6:00 PM (Evening)' },
                ]}
              />
              <Select
                label="Number of Guests"
                value={numberOfGuests.toString()}
                onChange={(e) => setNumberOfGuests(parseInt(e.target.value, 10) || 1)}
                options={[
                  { value: '1', label: '1 Guest' },
                  { value: '2', label: '2 Guests' },
                  { value: '3', label: '3 Guests' },
                  { value: '4', label: '4 Guests' },
                ]}
              />
            </div>
          </div>

          {/* Section 3: Room Selection (Live Availability with Category Filter & Full Catalog Access) */}
          <div className="space-y-3 pt-3 border-t border-[#E5D8B0]/60">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#DFB76C] text-[#0A0A0A] font-bold text-xs inline-flex items-center justify-center shrink-0">3</span>
                <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B]">
                  Room Selection (Live Availability)
                </h4>
              </div>
              <span className="text-xs text-[#475569]">
                <strong className="text-emerald-700 font-semibold">{availableRooms.length}</strong> available
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'All Suites', value: 'ALL' },
                { label: 'Classic', value: 'Classic' },
                { label: 'Deluxe', value: 'Deluxe' },
                { label: 'Executive Suite', value: 'Executive Suite' },
                { label: 'Balcony Suite', value: 'Balcony Suite' },
              ].map((cat) => {
                const count =
                  cat.value === 'ALL'
                    ? availableRooms.length
                    : availableRooms.filter((r) => r.category === cat.value).length;
                const isActive = categoryFilter === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategoryFilter(cat.value)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                      isActive
                        ? 'bg-[#1E293B] text-gold-400 border border-gold-500/50 shadow-xs'
                        : 'bg-[#FBF5DF] text-[#334155] hover:bg-ivory-200 border border-[#E5D8B0]'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-gold-500/20 text-gold-300'
                          : 'bg-charcoal-200/60 text-[#334155]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {availableRooms.length === 0 ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>No rooms available for the selected dates. Please adjust dates or checkout departures.</span>
              </div>
            ) : filteredAvailableRooms.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs text-[#334155] flex items-center justify-between">
                <span>No available suites in this category for the selected dates.</span>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className="text-gold-700 hover:text-gold-800 font-semibold underline text-xs cursor-pointer"
                >
                  View All Available Suites
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1.5 custom-scrollbar">
                {filteredAvailableRooms.map((room) => {
                  const isSelected = room.id === selectedRoomId;
                  return (
                    <div
                      key={room.id}
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        isSelected
                          ? 'border-[#D4AF37] bg-gold-50/90 shadow-sm ring-2 ring-[#D4AF37]/50'
                          : 'border-[#E5D8B0] bg-white hover:border-[#D4AF37]/50 hover:bg-gold-50/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-serif font-bold text-[#1E293B]">
                            Room {room.roomNumber}
                          </span>
                          <Badge variant={getHousekeepingBadgeVariant(room.housekeepingStatus)} size="sm">
                            {room.housekeepingStatus}
                          </Badge>
                        </div>
                        <span className="font-semibold text-xs text-[#9E7D22]">
                          {formatCurrency(room.nightlyRate)}/night
                        </span>
                      </div>
                      <div className="text-[11px] text-[#475569] mt-1 line-clamp-1">
                        {room.category} &bull; Floor {room.floor}
                      </div>
                      <div className="text-[10px] text-[#334155] mt-0.5">
                        {room.bedConfiguration} &bull; Up to {room.capacity} guests
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Amber Housekeeping Warning Banner */}
            {selectedRoom &&
              selectedRoom.housekeepingStatus !== 'CLEAN' &&
              selectedRoom.housekeepingStatus !== 'INSPECTED' && (
                <div className="mt-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>
                      Notice: Room <strong>{selectedRoom.roomNumber}</strong> is currently <strong>{selectedRoom.housekeepingStatus}</strong>.
                      {checkInImmediately && ' Immediate check-in will assign an uncleaned room to the guest.'}
                    </span>
                  </div>
                  {onUpdateHousekeeping && (
                    <button
                      type="button"
                      onClick={() => onUpdateHousekeeping(selectedRoom.id, 'INSPECTED')}
                      className="text-amber-900 font-bold underline ml-2 hover:text-amber-950 whitespace-nowrap cursor-pointer text-xs"
                    >
                      Force Mark Inspected
                    </button>
                  )}
                </div>
              )}
          </div>

          {/* Section 4: Billing & Customer Payment Tag */}
          {selectedRoom && (
            <div className="space-y-3 pt-3 border-t border-[#E5D8B0]/60">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#DFB76C] text-[#0A0A0A] font-bold text-xs inline-flex items-center justify-center shrink-0">4</span>
                <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#1E293B]">
                  Billing &amp; Customer Payment Tag
                </h4>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs space-y-1.5">
                <div className="flex justify-between text-[#334155]">
                  <span>Room Rate ({nights} {nights === 1 ? 'night' : 'nights'} @ {formatCurrency(selectedRoom.nightlyRate)}):</span>
                  <span>{formatCurrency(totalAccommodationAmount)}</span>
                </div>
                <div className="flex justify-between font-serif font-bold text-sm text-[#1E293B] pt-1.5 border-t border-[#E5D8B0]/60">
                  <span>Total Room Amount:</span>
                  <span>{formatCurrency(totalAccommodationAmount)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-[#475569]">
                  <span>Balance Remaining:</span>
                  <strong className={totalAccommodationAmount - depositAmount <= 0 ? 'text-emerald-700' : 'text-amber-800'}>
                    {formatCurrency(Math.max(0, totalAccommodationAmount - depositAmount))}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Input
                    label="Amount Paid (₦)"
                    type="number"
                    min={0}
                    max={totalAccommodationAmount}
                    placeholder="0"
                    value={depositAmountInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setDepositAmountInput('');
                        return;
                      }
                      const sanitized = raw.replace(/^0+(?=\d)/, '');
                      setDepositAmountInput(sanitized);
                    }}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDepositAmountInput(String(totalAccommodationAmount))}
                      className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-bold cursor-pointer"
                    >
                      Paid in Full
                    </button>
                    <button
                      type="button"
                      onClick={() => setDepositAmountInput('')}
                      className="px-2 py-1 rounded-md bg-[#FBF5DF] hover:bg-ivory-200 border border-[#E5D8B0] text-[#334155] text-[10px] font-semibold cursor-pointer"
                    >
                      Unpaid (₦0)
                    </button>
                  </div>
                </div>
                <Select
                  label="Payment Method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  options={[
                    { value: 'bank_transfer', label: 'Bank Transfer (Moniepoint)' },
                    { value: 'credit_card', label: 'POS / Card' },
                    { value: 'cash', label: 'Cash' },
                  ]}
                />
              </div>

              {/* Payment Tag / Reference Note */}
              <div className="space-y-1.5">
                <Input
                  label="Payment Tag / Reference (Editable Later)"
                  placeholder="e.g. Paid via Moniepoint, POS Receipt #104, Cash at Desk..."
                  value={paymentTag}
                  onChange={(e) => setPaymentTag(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Moniepoint Transfer',
                    'POS Terminal',
                    'Cash at Desk',
                    'Balance on Check-Out',
                    'Company Billed',
                  ].map((preset) => (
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

              {/* Immediate Check-In Toggle */}
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#1E293B] text-white cursor-pointer mt-2 border border-[#D4AF37]/30">
                <input
                  type="checkbox"
                  checked={checkInImmediately}
                  onChange={(e) => setCheckInImmediately(e.target.checked)}
                  className="rounded border-gray-400 text-gold-500 focus:ring-gold-400 w-4 h-4 cursor-pointer"
                />
                <div className="text-xs">
                  <span className="font-semibold block text-gold-300">
                    Check-In Immediately &amp; Issue Digital Key
                  </span>
                  <span className="text-[11px] text-ivory-300/80 block">
                    Activates stay folio and generates a 6-character alternating access code.
                  </span>
                </div>
              </label>
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5D8B0]/60">
            <Button variant="ghost" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={availableRooms.length === 0 || !selectedRoom}
              className="px-5 font-semibold"
            >
              {checkInImmediately ? 'Confirm & Check-In Now' : 'Confirm Walk-In Reservation'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export { WalkInModal as WalkInBookingModal };
