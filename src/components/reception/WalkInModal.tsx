'use client';

import React, { useState, useMemo, useEffect } from 'react';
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
  operationalDate = '2026-11-14',
  onConfirmWalkIn,
  onUpdateHousekeeping,
}) => {
  // Guest Details
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [idDocument, setIdDocument] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  // Dates & Guests
  const [checkInDate, setCheckInDate] = useState(operationalDate);
  const [checkOutDate, setCheckOutDate] = useState(() => {
    try {
      const d = new Date(operationalDate);
      d.setDate(d.getDate() + 1);
      return d.toISOString().slice(0, 10);
    } catch {
      return '2026-11-15';
    }
  });
  const [numberOfGuests, setNumberOfGuests] = useState(1);

  const handleCheckInDateChange = (val: string) => {
    setCheckInDate(val);
    if (val >= checkOutDate) {
      try {
        const d = new Date(val);
        d.setDate(d.getDate() + 1);
        setCheckOutDate(d.toISOString().slice(0, 10));
      } catch {
        // noop
      }
    }
  };

  // Selected Room
  const [selectedRoomId, setSelectedRoomId] = useState<string>(initialRoom?.id || '');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Payment & Immediate Check-in
  const [depositAmount, setDepositAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit_card');
  const [checkInImmediately, setCheckInImmediately] = useState<boolean>(true);

  // State
  const [error, setError] = useState<string>('');
  const [successResult, setSuccessResult] = useState<{
    reservation: Reservation;
    stay?: Stay;
    accessCode?: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Sync initial room if passed
  useEffect(() => {
    if (initialRoom) {
      setSelectedRoomId(initialRoom.id);
    }
  }, [initialRoom]);

  // Reset when opened
  useEffect(() => {
    if (isOpen) {
      setError('');
      setSuccessResult(null);
      setCopiedCode(false);
      setCheckInDate(operationalDate);
      try {
        const d = new Date(operationalDate);
        d.setDate(d.getDate() + 1);
        setCheckOutDate(d.toISOString().slice(0, 10));
      } catch {
        setCheckOutDate('2026-11-15');
      }
    }
  }, [isOpen, operationalDate]);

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

  // Financial Calculations
  const nights = useMemo(() => {
    try {
      const cin = new Date(checkInDate);
      const cout = new Date(checkOutDate);
      const diff = Math.round((cout.getTime() - cin.getTime()) / (1000 * 60 * 60 * 24));
      return Math.max(1, diff);
    } catch {
      return 1;
    }
  }, [checkInDate, checkOutDate]);

  const totalAccommodationAmount = useMemo(() => {
    if (!selectedRoom) return 0;
    const roomCharge = selectedRoom.nightlyRate * nights;
    const tax = Math.round(roomCharge * 0.08 * 100) / 100;
    return roomCharge + tax;
  }, [selectedRoom, nights]);

  // Form Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!guestName.trim()) {
      setError('Guest full name is required.');
      return;
    }
    if (!guestEmail.trim()) {
      setError('Guest email address is required.');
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
      numberOfGuests,
      totalAmount: totalAccommodationAmount,
      depositPaid: paid,
      paymentStatus: paid >= totalAccommodationAmount ? 'paid' : paid > 0 ? 'partially_paid' : 'pending',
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
            <h3 className="font-serif text-xl font-bold text-charcoal-900">
              Walk-In Booking Confirmed!
            </h3>
            <p className="text-xs text-charcoal-500 mt-1">
              Reservation <strong>{successResult.reservation.reference}</strong> has been created for{' '}
              <strong>{successResult.reservation.guestName}</strong> in Room{' '}
              <strong>{successResult.reservation.roomNumber}</strong>.
            </p>
          </div>

          {/* Luxury Access Code Card */}
          {successResult.accessCode && (
            <div className="max-w-md mx-auto p-6 rounded-2xl bg-gradient-to-br from-[#101C33] via-[#121212] to-[#0A0A0A] text-white shadow-luxury-lg border border-[#D4AF37]/50 text-left space-y-3">
              <div className="flex items-center justify-between text-xs text-[#D4AF37]">
                <span className="font-serif tracking-widest uppercase font-semibold">The Grand Paramount</span>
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

              <div className="pt-2 border-t border-ivory-300 flex justify-between text-xs text-ivory-300">
                <span>Room {successResult.reservation.roomNumber}</span>
                <span>Checkout: {successResult.reservation.checkOutDate}</span>
              </div>
            </div>
          )}

          <div className="flex justify-center pt-2">
            <Button variant="primary" onClick={onClose} className="px-6 font-semibold">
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
              <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-charcoal-700">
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
                label="Email Address *"
                type="email"
                placeholder="marcus.brody@example.com"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                required
              />
              <Input
                label="Phone Number *"
                placeholder="+1 (555) 489-3321"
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
          <div className="space-y-3 pt-3 border-t border-ivory-200">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#DFB76C] text-[#0A0A0A] font-bold text-xs inline-flex items-center justify-center shrink-0">2</span>
              <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                Stay Dates &amp; Occupancy
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Check-In Date *"
                type="date"
                min={operationalDate}
                value={checkInDate}
                onChange={(e) => handleCheckInDateChange(e.target.value)}
                required
              />
              <Input
                label="Check-Out Date *"
                type="date"
                min={checkInDate}
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                required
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
          <div className="space-y-3 pt-3 border-t border-ivory-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#DFB76C] text-[#0A0A0A] font-bold text-xs inline-flex items-center justify-center shrink-0">3</span>
                <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                  Room Selection (Live Availability)
                </h4>
              </div>
              <span className="text-xs text-charcoal-500">
                <strong className="text-emerald-700 font-semibold">{availableRooms.length}</strong> available
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'All Suites', value: 'ALL' },
                { label: 'Standard Deluxe', value: 'Standard Deluxe' },
                { label: 'Executive Suite', value: 'Executive Suite' },
                { label: 'Grand Luxury', value: 'Grand Luxury Suite' },
                { label: 'Presidential', value: 'Presidential Penthouse' },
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
                        ? 'bg-navy-950 text-gold-400 border border-gold-500/50 shadow-xs'
                        : 'bg-ivory-100 text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-gold-500/20 text-gold-300'
                          : 'bg-charcoal-200/60 text-charcoal-600'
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
              <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 text-xs text-charcoal-600 flex items-center justify-between">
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
                          : 'border-ivory-300 bg-white hover:border-[#D4AF37]/50 hover:bg-gold-50/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-serif font-bold text-charcoal-900">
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
                      <div className="text-[11px] text-charcoal-500 mt-1 line-clamp-1">
                        {room.category} &bull; Floor {room.floor}
                      </div>
                      <div className="text-[10px] text-charcoal-600 mt-0.5">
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

          {/* Section 4: Billing & Deposit */}
          {selectedRoom && (
            <div className="space-y-3 pt-3 border-t border-ivory-200">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#DFB76C] text-[#0A0A0A] font-bold text-xs inline-flex items-center justify-center shrink-0">4</span>
                <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                  Billing &amp; Deposit
                </h4>
              </div>

              <div className="p-3.5 rounded-xl bg-ivory-100 border border-ivory-300 text-xs space-y-1.5">
                <div className="flex justify-between text-charcoal-600">
                  <span>Room Rate ({nights} nights @ {formatCurrency(selectedRoom.nightlyRate)}):</span>
                  <span>{formatCurrency(selectedRoom.nightlyRate * nights)}</span>
                </div>
                <div className="flex justify-between text-charcoal-600">
                  <span>Occupancy Tax (8%):</span>
                  <span>{formatCurrency(Math.round(selectedRoom.nightlyRate * nights * 0.08 * 100) / 100)}</span>
                </div>
                <div className="flex justify-between font-serif font-bold text-sm text-charcoal-900 pt-1.5 border-t border-ivory-200">
                  <span>Total Estimated Folio:</span>
                  <span>{formatCurrency(totalAccommodationAmount)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Advance Deposit ($)"
                  type="number"
                  min={0}
                  max={totalAccommodationAmount}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(parseFloat(e.target.value) || 0)}
                />
                <Select
                  label="Payment Method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  options={[
                    { value: 'credit_card', label: 'Credit Card' },
                    { value: 'cash', label: 'Cash' },
                    { value: 'bank_transfer', label: 'Bank Transfer' },
                  ]}
                />
              </div>

              {/* Immediate Check-In Toggle */}
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-navy-950 text-white cursor-pointer mt-2 border border-[#D4AF37]/30">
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
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-ivory-200">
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
