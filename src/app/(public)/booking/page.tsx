'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { AVAILABLE_ADDONS, type BookingAddon } from '@/components/booking/Step4Addons';
import { Step8Confirmation } from '@/components/booking/Step8Confirmation';
import {
  Calendar,
  Users,
  BedDouble,
  Car,
  Wine,
  Sparkles,
  Coffee,
  UserCheck,
  CreditCard,
  Building2,
  Globe,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Lock,
  Check,
  Loader2,
  ShieldAlert,
  ArrowRight,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/formatters';
import {
  getTodayDateString,
  getTomorrowDateString,
  calculateNights,
  isValidDateRange,
  isRoomAvailable,
} from '@/lib/dateUtils';
import { generateUniqueAccessCode } from '@/lib/accessCode';
import type { Reservation, PaymentMethod, PaymentStatus, RoomCategory } from '@/store/types';

interface GuestFormData {
  title: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  specialRequests: string;
}

const CATEGORY_TABS: { label: string; value: string }[] = [
  { label: 'All Suites', value: 'ALL' },
  { label: 'Standard Deluxe', value: 'Standard Deluxe' },
  { label: 'Executive Suite', value: 'Executive Suite' },
  { label: 'Grand Luxury', value: 'Grand Luxury Suite' },
  { label: 'Presidential', value: 'Presidential Penthouse' },
];

function BookingEngineContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const rooms = useHotelStore((state) => state.rooms);
  const reservations = useHotelStore((state) => state.reservations);
  const createReservation = useHotelStore((state) => state.createReservation);

  // Section 1: Dates & Guests
  const [checkInDate, setCheckInDate] = useState<string>(getTodayDateString());
  const [checkOutDate, setCheckOutDate] = useState<string>(getTomorrowDateString());
  const [adults, setAdults] = useState<number>(2);
  const [childrenCount, setChildrenCount] = useState<number>(0);

  // Section 2: Room Selection
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Section 3: Add-Ons
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  // Section 4: Guest Information
  const [guestInfo, setGuestInfo] = useState<GuestFormData>({
    title: 'Mr.',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    specialRequests: '',
  });

  // Section 5: Payment & Deposit Choice
  const [depositChoice, setDepositChoice] = useState<'full' | 'deposit'>('full');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit_card');
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8892');
  const [cardHolder, setCardHolder] = useState('VICTORIA HAWTHORNE');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvc, setCardCvc] = useState('742');

  // Submission & Confirmation View
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitStageText, setSubmitStageText] = useState<string>('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);
  const [issuedAccessCode, setIssuedAccessCode] = useState<string>('');

  // Pre-populate search query parameters on mount
  useEffect(() => {
    const qRoomId = searchParams.get('roomId');
    const qCheckIn = searchParams.get('checkIn');
    const qCheckOut = searchParams.get('checkOut');
    const qGuests = searchParams.get('guests');

    if (qCheckIn) setCheckInDate(qCheckIn);
    if (qCheckOut) setCheckOutDate(qCheckOut);
    if (qGuests) {
      const parsedGuests = parseInt(qGuests, 10);
      if (!isNaN(parsedGuests) && parsedGuests > 0) {
        setAdults(Math.min(6, Math.max(1, parsedGuests)));
      }
    }
    if (qRoomId && rooms.length > 0) {
      const foundRoom = rooms.find((r) => r.id === qRoomId || r.roomNumber === qRoomId);
      if (foundRoom) {
        setSelectedRoomId(foundRoom.id);
        if (foundRoom.category) {
          setCategoryFilter(foundRoom.category);
        }
      }
    }
  }, [searchParams, rooms]);

  // Handle Check-in date adjustment with automatic checkout date bump
  const handleCheckInChange = (newDate: string) => {
    setCheckInDate(newDate);
    if (formErrors.dates) setFormErrors((prev) => ({ ...prev, dates: '' }));

    if (newDate >= checkOutDate) {
      try {
        const d = new Date(newDate);
        d.setDate(d.getDate() + 1);
        setCheckOutDate(d.toISOString().slice(0, 10));
      } catch {
        // Fallback
      }
    }
  };

  const handleCheckOutChange = (newDate: string) => {
    setCheckOutDate(newDate);
    if (formErrors.dates) setFormErrors((prev) => ({ ...prev, dates: '' }));
  };

  const totalGuests = adults + childrenCount;
  const nights = Math.max(1, calculateNights(checkInDate, checkOutDate));

  // Filter candidate rooms accommodating party size
  const candidateRooms = useMemo(() => {
    return rooms.filter((r) => r.capacity >= totalGuests);
  }, [rooms, totalGuests]);

  // Compute live availability per room
  const roomsWithAvailability = useMemo(() => {
    return candidateRooms.map((room) => {
      const isAvailable = isRoomAvailable(room.id, checkInDate, checkOutDate, reservations);
      return {
        room,
        isAvailable,
      };
    });
  }, [candidateRooms, checkInDate, checkOutDate, reservations]);

  // Filter rooms by category tab
  const displayedRooms = useMemo(() => {
    if (categoryFilter === 'ALL') return roomsWithAvailability;
    return roomsWithAvailability.filter((item) => item.room.category === categoryFilter);
  }, [roomsWithAvailability, categoryFilter]);

  const availableCount = roomsWithAvailability.filter((r) => r.isAvailable).length;

  // Selected Room Details
  const selectedRoom = useMemo(() => {
    return rooms.find((r) => r.id === selectedRoomId) || null;
  }, [rooms, selectedRoomId]);

  // Default select first available room if none selected or selected becomes invalid
  useEffect(() => {
    if (roomsWithAvailability.length > 0) {
      const isCurrentlyValid = roomsWithAvailability.some(
        (item) => item.room.id === selectedRoomId && item.isAvailable
      );
      if (!isCurrentlyValid) {
        const firstAvailable = roomsWithAvailability.find((item) => item.isAvailable);
        if (firstAvailable) {
          setSelectedRoomId(firstAvailable.room.id);
        }
      }
    }
  }, [roomsWithAvailability, selectedRoomId]);

  // Add-on toggle handler
  const handleToggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Guest info field change handler
  const handleGuestInfoChange = (field: keyof GuestFormData, val: string) => {
    setGuestInfo((prev) => ({ ...prev, [field]: val }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  // Financial Calculations
  const roomSubtotal = selectedRoom ? selectedRoom.nightlyRate * nights : 0;
  const selectedAddons = AVAILABLE_ADDONS.filter((a) => selectedAddonIds.includes(a.id));
  const addonsTotal = selectedAddons.reduce((sum, a) => {
    const cost = a.priceType === 'per_night_guest' ? a.price * nights * totalGuests : a.price;
    return sum + cost;
  }, 0);
  const taxableTotal = roomSubtotal + addonsTotal;
  const tax = Math.round(taxableTotal * 0.1 * 100) / 100;
  const grandTotal = taxableTotal + tax;
  const depositAmount = Math.min(500, Math.round(grandTotal * 0.25));
  const amountDueNow = depositChoice === 'full' ? grandTotal : depositAmount;
  const balanceDueLater = Math.max(0, grandTotal - amountDueNow);

  // Comprehensive Form Validation
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!isValidDateRange(checkInDate, checkOutDate)) {
      errors.dates = 'Please select a valid check-out date after your check-in date.';
    }

    if (!selectedRoom) {
      errors.room = 'Please select an available suite for your reservation.';
    } else if (!isRoomAvailable(selectedRoom.id, checkInDate, checkOutDate, reservations)) {
      errors.room = `Suite ${selectedRoom.roomNumber} is unavailable for selected dates. Please choose another suite.`;
    }

    if (!guestInfo.firstName.trim()) {
      errors.firstName = 'First name is required.';
    }
    if (!guestInfo.lastName.trim()) {
      errors.lastName = 'Last name is required.';
    }
    if (!guestInfo.email.trim() || !guestInfo.email.includes('@')) {
      errors.email = 'A valid email address is required.';
    }
    if (!guestInfo.phone.trim() || guestInfo.phone.trim().replace(/\D/g, '').length < 7) {
      errors.phone = 'A valid phone number (min 7 digits) is required.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Primary Single-Step Submission Handler
  const handleConfirmReservation = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      // Scroll to the first error
      const firstErrEl = document.querySelector('[data-error="true"]');
      if (firstErrEl) {
        firstErrEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (!selectedRoom) return;

    setIsSubmitting(true);
    setSubmitStageText('Verifying suite availability & authorization...');

    setTimeout(() => {
      setSubmitStageText('Securing reservation token in guest ledger...');
    }, 350);

    setTimeout(() => {
      setSubmitStageText('Issuing dynamic 6-character digital room key...');
    }, 650);

    setTimeout(() => {
      // Generate guaranteed 6-character alternating access code: ^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$
      const accessCode = generateUniqueAccessCode(reservations);
      const reference = `RES-${Date.now().toString().slice(-6)}`;
      const depositPaid = amountDueNow;
      const paymentStatus: PaymentStatus =
        depositPaid >= grandTotal ? 'paid' : 'partially_paid';

      const newRes = createReservation({
        reference,
        guestId: `guest-${Date.now().toString().slice(-4)}`,
        guestName: `${guestInfo.title} ${guestInfo.firstName} ${guestInfo.lastName}`.trim(),
        guestEmail: guestInfo.email,
        guestPhone: guestInfo.phone,
        roomId: selectedRoom.id,
        roomNumber: selectedRoom.roomNumber,
        roomCategory: selectedRoom.category,
        checkInDate,
        checkOutDate,
        numberOfGuests: totalGuests,
        totalAmount: grandTotal,
        depositPaid,
        paymentStatus,
        status: 'confirmed',
        bookingSource: 'direct_web',
        specialRequests: guestInfo.specialRequests,
        accessCode,
      });

      setConfirmedReservation(newRes);
      setIssuedAccessCode(accessCode);
      setIsSubmitting(false);
      setIsConfirmed(true);

      // Scroll to top
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 950);
  };

  // Reset to form to make another reservation
  const handleResetForm = () => {
    setIsConfirmed(false);
    setConfirmedReservation(null);
    setIssuedAccessCode('');
    setFormErrors({});
  };

  // If confirmed, render the Confirmation View
  if (isConfirmed && confirmedReservation && selectedRoom) {
    return (
      <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full">
        <Step8Confirmation
          reservation={confirmedReservation}
          room={selectedRoom}
          accessCode={issuedAccessCode}
          onBookAnother={handleResetForm}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Brand Header & Headline */}
      <div className="mb-8 text-center max-w-3xl mx-auto space-y-2.5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 text-gold-700 text-xs font-bold uppercase tracking-widest border border-gold-500/20">
          <Sparkles className="w-3.5 h-3.5 text-gold-600" />
          <span>PARAMOUNT PLACE &bull; DIRECT RESERVATION</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal-900 tracking-tight">
          Reserve Your Luxury Sanctuary
        </h1>
        <p className="text-sm sm:text-base text-charcoal-600 leading-relaxed">
          Best rate guarantee, instant folio reservation, and dynamic digital room key issuance in one seamless step.
        </p>
      </div>

      {/* Main Single-Step Form Grid: 2-Column Responsive Layout */}
      <form onSubmit={handleConfirmReservation} noValidate>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: All Unified Form Sections (col-span-7 / xl:col-span-8) */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-8">
            {/* ======================================================== */}
            {/* SECTION 1: STAY DATES & GUESTS */}
            {/* ======================================================== */}
            <section
              data-error={!!formErrors.dates}
              className={`bg-white rounded-2xl p-6 sm:p-8 shadow-sm border transition-all ${
                formErrors.dates
                  ? 'border-rose-400 ring-2 ring-rose-300'
                  : 'border-ivory-300'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-ivory-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                    1
                  </div>
                  <div>
                    <h2 className="font-serif text-xl font-bold text-charcoal-900">
                      Stay Dates &amp; Traveling Party
                    </h2>
                    <p className="text-xs text-charcoal-500">
                      Select arrival, departure, and guest count.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="gold" size="sm">
                    {nights} {nights === 1 ? 'Night' : 'Nights'}
                  </Badge>
                  <Badge variant="outline" size="sm">
                    {totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'}
                  </Badge>
                </div>
              </div>

              {formErrors.dates && (
                <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formErrors.dates}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                {/* Check-In Date */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Check-In Date *
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={checkInDate}
                      min={getTodayDateString()}
                      onChange={(e) => handleCheckInChange(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-xs"
                    />
                  </div>
                  <span className="text-[11px] text-charcoal-400 block">Check-in begins at 3:00 PM</span>
                </div>

                {/* Check-Out Date */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Check-Out Date *
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={checkOutDate}
                      min={checkInDate || getTodayDateString()}
                      onChange={(e) => handleCheckOutChange(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-xs"
                    />
                  </div>
                  <span className="text-[11px] text-charcoal-400 block">Check-out by 11:00 AM</span>
                </div>

                {/* Adults Stepper */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Adults (Age 13+)
                  </label>
                  <div className="flex items-center justify-between min-h-[44px] px-4 rounded-xl border border-charcoal-300 bg-ivory-50 shadow-xs">
                    <span className="text-xs sm:text-sm font-semibold text-charcoal-900">
                      {adults} {adults === 1 ? 'Adult' : 'Adults'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAdults((prev) => Math.max(1, prev - 1))}
                        disabled={adults <= 1}
                        className="w-8 h-8 rounded-lg bg-white border border-charcoal-300 hover:border-gold-500 text-charcoal-800 disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
                        aria-label="Decrease adults"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdults((prev) => Math.min(6, prev + 1))}
                        disabled={adults >= 6}
                        className="w-8 h-8 rounded-lg bg-white border border-charcoal-300 hover:border-gold-500 text-charcoal-800 disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
                        aria-label="Increase adults"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Children Stepper */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Children (Age 0-12)
                  </label>
                  <div className="flex items-center justify-between min-h-[44px] px-4 rounded-xl border border-charcoal-300 bg-ivory-50 shadow-xs">
                    <span className="text-xs sm:text-sm font-semibold text-charcoal-900">
                      {childrenCount} {childrenCount === 1 ? 'Child' : 'Children'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChildrenCount((prev) => Math.max(0, prev - 1))}
                        disabled={childrenCount <= 0}
                        className="w-8 h-8 rounded-lg bg-white border border-charcoal-300 hover:border-gold-500 text-charcoal-800 disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
                        aria-label="Decrease children"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => setChildrenCount((prev) => Math.min(4, prev + 1))}
                        disabled={childrenCount >= 4}
                        className="w-8 h-8 rounded-lg bg-white border border-charcoal-300 hover:border-gold-500 text-charcoal-800 disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
                        aria-label="Increase children"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ======================================================== */}
            {/* SECTION 2: SUITE SELECTION */}
            {/* ======================================================== */}
            <section
              data-error={!!formErrors.room}
              className={`bg-white rounded-2xl p-6 sm:p-8 shadow-sm border transition-all ${
                formErrors.room
                  ? 'border-rose-400 ring-2 ring-rose-300'
                  : 'border-ivory-300'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-ivory-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                    2
                  </div>
                  <div>
                    <h2 className="font-serif text-xl font-bold text-charcoal-900">
                      Select Your Suite
                    </h2>
                    <p className="text-xs text-charcoal-500">
                      Collision detection verifies real-time dates against existing reservations.
                    </p>
                  </div>
                </div>
                <Badge variant="gold" size="sm">
                  {availableCount} Available for Selected Dates
                </Badge>
              </div>

              {formErrors.room && (
                <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formErrors.room}</span>
                </div>
              )}

              {/* Category Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 pt-4">
                {CATEGORY_TABS.map((tab) => {
                  const count =
                    tab.value === 'ALL'
                      ? roomsWithAvailability.length
                      : roomsWithAvailability.filter((item) => item.room.category === tab.value).length;
                  const isActive = categoryFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setCategoryFilter(tab.value)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-navy-950 text-gold-400 border border-gold-500/50 shadow-xs'
                          : 'bg-ivory-100 text-charcoal-600 hover:bg-ivory-200 border border-ivory-300'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                          isActive
                            ? 'bg-gold-500/20 text-gold-300'
                            : 'bg-charcoal-200/70 text-charcoal-600'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Room Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                {displayedRooms.map(({ room, isAvailable }) => {
                  const isSelected = selectedRoomId === room.id;
                  const roomTotal = room.nightlyRate * nights;

                  return (
                    <div
                      key={room.id}
                      onClick={() => {
                        if (isAvailable) {
                          setSelectedRoomId(room.id);
                          if (formErrors.room) setFormErrors((prev) => ({ ...prev, room: '' }));
                        }
                      }}
                      className={`rounded-2xl border transition-all p-5 flex flex-col justify-between relative overflow-hidden ${
                        !isAvailable
                          ? 'border-ivory-300 bg-ivory-100/60 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'border-[#D4AF37] ring-2 ring-[#D4AF37] bg-gold-50/30 shadow-md cursor-pointer'
                          : 'border-ivory-300 bg-white hover:border-gold-400 hover:shadow-xs cursor-pointer'
                      }`}
                    >
                      {isSelected && (
                        <div className="absolute top-0 right-0 bg-[#D4AF37] text-charcoal-950 text-[10px] font-bold px-3 py-0.5 rounded-bl-lg shadow-xs flex items-center gap-1">
                          <Check className="w-3 h-3 stroke-[3]" />
                          <span>Selected</span>
                        </div>
                      )}

                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <span className="text-[10px] font-mono font-bold text-gold-700 bg-gold-100/80 px-2 py-0.5 rounded">
                              Suite {room.roomNumber}
                            </span>
                            <h3 className="font-serif text-lg font-bold text-charcoal-900 mt-1">
                              {room.category}
                            </h3>
                          </div>

                          <div className="pt-1">
                            {isAvailable ? (
                              <Badge variant={isSelected ? 'gold' : 'success'} size="sm">
                                {isSelected ? 'Selected' : 'Available'}
                              </Badge>
                            ) : (
                              <Badge variant="danger" size="sm">
                                Unavailable
                              </Badge>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-charcoal-600 line-clamp-2 leading-relaxed">
                          {room.description}
                        </p>

                        <div className="flex items-center gap-4 text-xs text-charcoal-500 mt-3 pt-2 border-t border-ivory-200">
                          <span className="flex items-center gap-1">
                            <BedDouble className="w-3.5 h-3.5 text-gold-600" />
                            {room.bedConfiguration}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-gold-600" />
                            Up to {room.capacity}
                          </span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-ivory-200 mt-4 flex items-center justify-between">
                        <div>
                          <span className="text-[11px] text-charcoal-500 block">Nightly Rate</span>
                          <span className="font-serif text-lg font-bold text-gold-800">
                            {formatCurrency(room.nightlyRate)}
                          </span>
                          <span className="text-xs text-charcoal-500 font-medium ml-1">
                            ({formatCurrency(roomTotal)} for {nights}n)
                          </span>
                        </div>

                        {isAvailable ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRoomId(room.id);
                              if (formErrors.room) setFormErrors((prev) => ({ ...prev, room: '' }));
                            }}
                            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-navy-950 text-gold-400 shadow-xs'
                                : 'bg-ivory-200 text-charcoal-800 hover:bg-gold-500 hover:text-charcoal-950'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Reserved
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ======================================================== */}
            {/* SECTION 3: ADD-ONS & ENHANCEMENTS */}
            {/* ======================================================== */}
            <section className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-ivory-300">
              <div className="flex items-center gap-2.5 pb-4 border-b border-ivory-200">
                <div className="w-8 h-8 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                  3
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold text-charcoal-900">
                    Bespoke Enhancements (Optional)
                  </h2>
                  <p className="text-xs text-charcoal-500">
                    Tailor your stay with private chauffeured transfer, spa, champagne, or dining.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                {AVAILABLE_ADDONS.map((addon) => {
                  const isChecked = selectedAddonIds.includes(addon.id);
                  const calculatedCost =
                    addon.priceType === 'per_night_guest'
                      ? addon.price * nights * totalGuests
                      : addon.price;

                  let AddonIcon = Sparkles;
                  if (addon.id === 'addon-transfer') AddonIcon = Car;
                  if (addon.id === 'addon-champagne') AddonIcon = Wine;
                  if (addon.id === 'addon-spa') AddonIcon = Sparkles;
                  if (addon.id === 'addon-breakfast') AddonIcon = Coffee;

                  return (
                    <div
                      key={addon.id}
                      onClick={() => handleToggleAddon(addon.id)}
                      className={`p-4 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                        isChecked
                          ? 'border-[#D4AF37] bg-gold-50/30 ring-1 ring-[#D4AF37] shadow-xs'
                          : 'border-ivory-300 bg-white hover:border-ivory-400'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isChecked ? 'bg-gold-500 text-charcoal-950' : 'bg-ivory-100 text-charcoal-600'
                          }`}
                        >
                          <AddonIcon className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs font-bold text-charcoal-900">{addon.name}</h4>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleAddon(addon.id)}
                              className="w-4 h-4 rounded text-gold-600 focus:ring-gold-500 cursor-pointer"
                              onClick={(e) => e.stopPropagation()}
                            />
                          </div>
                          <p className="text-[11px] text-charcoal-500 mt-1 leading-relaxed">
                            {addon.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-ivory-200 flex items-center justify-between text-xs">
                        <span className="text-charcoal-400 text-[11px]">
                          {addon.priceType === 'per_night_guest'
                            ? `${formatCurrency(addon.price)} / guest / night`
                            : 'Flat enhancement'}
                        </span>
                        <strong className="text-gold-800 font-serif font-bold">
                          +{formatCurrency(calculatedCost)}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ======================================================== */}
            {/* SECTION 4: GUEST INFORMATION */}
            {/* ======================================================== */}
            <section
              data-error={
                !!formErrors.firstName ||
                !!formErrors.lastName ||
                !!formErrors.email ||
                !!formErrors.phone
              }
              className={`bg-white rounded-2xl p-6 sm:p-8 shadow-sm border transition-all ${
                formErrors.firstName || formErrors.lastName || formErrors.email || formErrors.phone
                  ? 'border-rose-400 ring-2 ring-rose-300'
                  : 'border-ivory-300'
              }`}
            >
              <div className="flex items-center gap-2.5 pb-4 border-b border-ivory-200">
                <div className="w-8 h-8 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                  4
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold text-charcoal-900">
                    Primary Guest Details
                  </h2>
                  <p className="text-xs text-charcoal-500">
                    Registered guest contact for reservation confirmation and dynamic access key delivery.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-6 gap-4 pt-4">
                {/* Title */}
                <div className="sm:col-span-1 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Title
                  </label>
                  <select
                    value={guestInfo.title}
                    onChange={(e) => handleGuestInfoChange('title', e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-xs"
                  >
                    <option value="Mr.">Mr.</option>
                    <option value="Ms.">Ms.</option>
                    <option value="Mrs.">Mrs.</option>
                    <option value="Dr.">Dr.</option>
                    <option value="Prof.">Prof.</option>
                  </select>
                </div>

                {/* First Name */}
                <div className="sm:col-span-2.5 sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Alexander"
                    value={guestInfo.firstName}
                    onChange={(e) => handleGuestInfoChange('firstName', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.firstName
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.firstName && (
                    <span className="text-[11px] text-rose-600 block">{formErrors.firstName}</span>
                  )}
                </div>

                {/* Last Name */}
                <div className="sm:col-span-3 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vance"
                    value={guestInfo.lastName}
                    onChange={(e) => handleGuestInfoChange('lastName', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.lastName
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.lastName && (
                    <span className="text-[11px] text-rose-600 block">{formErrors.lastName}</span>
                  )}
                </div>

                {/* Email Address */}
                <div className="sm:col-span-3 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. alexander.vance@luxury.com"
                    value={guestInfo.email}
                    onChange={(e) => handleGuestInfoChange('email', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.email
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.email && (
                    <span className="text-[11px] text-rose-600 block">{formErrors.email}</span>
                  )}
                </div>

                {/* Mobile Phone */}
                <div className="sm:col-span-3 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Mobile Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. +1 (555) 234-5678"
                    value={guestInfo.phone}
                    onChange={(e) => handleGuestInfoChange('phone', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.phone
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.phone && (
                    <span className="text-[11px] text-rose-600 block">{formErrors.phone}</span>
                  )}
                </div>

                {/* Special Requests */}
                <div className="sm:col-span-6 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Special Requests or Arrival Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Late night arrival after 10 PM, feather-free pillows requested."
                    value={guestInfo.specialRequests}
                    onChange={(e) => handleGuestInfoChange('specialRequests', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-xs"
                  />
                </div>
              </div>
            </section>

            {/* ======================================================== */}
            {/* SECTION 5: PAYMENT & DEPOSIT ALLOCATION */}
            {/* ======================================================== */}
            <section className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-ivory-300 space-y-5">
              <div className="flex items-center gap-2.5 pb-4 border-b border-ivory-200">
                <div className="w-8 h-8 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                  5
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold text-charcoal-900">
                    Payment Method &amp; Deposit Allocation
                  </h2>
                  <p className="text-xs text-charcoal-500">
                    Choose between full payment or a 25% deposit. Simulated transaction authorization.
                  </p>
                </div>
              </div>

              {/* Deposit Choice Segmented Control */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                  Select Settlement Schedule
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => setDepositChoice('full')}
                    className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
                      depositChoice === 'full'
                        ? 'border-[#D4AF37] bg-gold-50/40 ring-1 ring-[#D4AF37] shadow-xs'
                        : 'border-ivory-300 bg-white hover:border-ivory-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-charcoal-900">Pay Full Amount Now</span>
                      <span className="font-serif font-bold text-sm text-gold-800">
                        {formatCurrency(grandTotal)}
                      </span>
                    </div>
                    <p className="text-[11px] text-charcoal-500 mt-1">
                      100% room rate, add-ons, and taxes fully pre-settled for expedited check-in.
                    </p>
                  </div>

                  <div
                    onClick={() => setDepositChoice('deposit')}
                    className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
                      depositChoice === 'deposit'
                        ? 'border-[#D4AF37] bg-gold-50/40 ring-1 ring-[#D4AF37] shadow-xs'
                        : 'border-ivory-300 bg-white hover:border-ivory-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-charcoal-900">25% Advance Deposit</span>
                      <span className="font-serif font-bold text-sm text-gold-800">
                        {formatCurrency(depositAmount)}
                      </span>
                    </div>
                    <p className="text-[11px] text-charcoal-500 mt-1">
                      Pay {formatCurrency(depositAmount)} now to secure booking; remaining {formatCurrency(grandTotal - depositAmount)} settled at arrival.
                    </p>
                  </div>
                </div>
              </div>

              {/* Payment Method Tabs */}
              <div className="space-y-2 pt-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                  Simulated Payment Method
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('credit_card')}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      paymentMethod === 'credit_card'
                        ? 'border-[#D4AF37] bg-gold-50/30 ring-1 ring-[#D4AF37] font-semibold'
                        : 'border-ivory-300 bg-white hover:bg-ivory-50'
                    }`}
                  >
                    <CreditCard
                      className={`w-4 h-4 ${
                        paymentMethod === 'credit_card' ? 'text-gold-700' : 'text-charcoal-500'
                      }`}
                    />
                    <div>
                      <span className="block text-xs text-charcoal-900">Credit / Debit Card</span>
                      <span className="block text-[10px] text-charcoal-400">Amex, Visa, MC</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bank_transfer')}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      paymentMethod === 'bank_transfer'
                        ? 'border-[#D4AF37] bg-gold-50/30 ring-1 ring-[#D4AF37] font-semibold'
                        : 'border-ivory-300 bg-white hover:bg-ivory-50'
                    }`}
                  >
                    <Building2
                      className={`w-4 h-4 ${
                        paymentMethod === 'bank_transfer' ? 'text-gold-700' : 'text-charcoal-500'
                      }`}
                    />
                    <div>
                      <span className="block text-xs text-charcoal-900">Wire / Bank Transfer</span>
                      <span className="block text-[10px] text-charcoal-400">Swift / ACH</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('online')}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      paymentMethod === 'online'
                        ? 'border-[#D4AF37] bg-gold-50/30 ring-1 ring-[#D4AF37] font-semibold'
                        : 'border-ivory-300 bg-white hover:bg-ivory-50'
                    }`}
                  >
                    <Globe
                      className={`w-4 h-4 ${
                        paymentMethod === 'online' ? 'text-gold-700' : 'text-charcoal-500'
                      }`}
                    />
                    <div>
                      <span className="block text-xs text-charcoal-900">Digital Express Pay</span>
                      <span className="block text-[10px] text-charcoal-400">Instant Wallet</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Simulated Card / Wire Credentials Display */}
              <div className="p-4 rounded-xl bg-ivory-50 border border-ivory-300 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-charcoal-800 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-gold-600" />
                    <span>Encrypted Demo Payment Channel</span>
                  </span>
                  <Badge variant="gold" size="sm">
                    Sandbox Demo Mode
                  </Badge>
                </div>

                {paymentMethod === 'credit_card' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="col-span-2">
                      <span className="block text-[10px] text-charcoal-500 uppercase font-semibold">
                        Card Number
                      </span>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        className="w-full mt-1 px-3 py-1.5 rounded-lg border border-charcoal-300 bg-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-charcoal-500 uppercase font-semibold">
                        Expires
                      </span>
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className="w-full mt-1 px-3 py-1.5 rounded-lg border border-charcoal-300 bg-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-charcoal-500 uppercase font-semibold">
                        CVC
                      </span>
                      <input
                        type="text"
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value)}
                        className="w-full mt-1 px-3 py-1.5 rounded-lg border border-charcoal-300 bg-white font-mono text-xs"
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'bank_transfer' && (
                  <div className="text-xs text-charcoal-600 space-y-1">
                    <div className="flex justify-between">
                      <span>Beneficiary:</span>
                      <strong className="text-charcoal-900">Grand Paramount Hospitality LLC</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Routing / SWIFT:</span>
                      <span className="font-mono text-charcoal-900">PARAMUS33XXX</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Settlement Account:</span>
                      <span className="font-mono text-charcoal-900">8941-2094-1102</span>
                    </div>
                  </div>
                )}

                {paymentMethod === 'online' && (
                  <div className="text-xs text-charcoal-600 flex items-center justify-between">
                    <span>Express Digital Settlement via Apple Pay / Demo Folio Pay</span>
                    <Badge variant="success" size="sm">
                      Pre-Authorized
                    </Badge>
                  </div>
                )}

                <div className="text-[11px] text-charcoal-500 flex items-center gap-1.5 pt-1 border-t border-ivory-200">
                  <Info className="w-3.5 h-3.5 text-charcoal-400 shrink-0" />
                  <span>
                    No real credit card charges are processed. Confirmation instantly issues your access code.
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* ======================================================== */}
          {/* RIGHT COLUMN: STICKY ORDER SUMMARY & PRIMARY SUBMISSION */}
          {/* ======================================================== */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="bg-navy-950 text-ivory-100 rounded-2xl p-6 border border-gold-500/30 shadow-xl space-y-6 relative overflow-hidden max-h-[calc(100vh-7rem)] overflow-y-auto">
              <div className="absolute top-0 right-0 -mr-8 -mt-8 w-36 h-36 bg-gold-500/10 rounded-full blur-2xl" />

              {/* Sidebar Header */}
              <div className="relative z-10 flex items-center justify-between pb-4 border-b border-navy-800">
                <div>
                  <span className="text-[10px] font-bold tracking-widest uppercase text-gold-400 block">
                    Reservation Folio
                  </span>
                  <h3 className="font-serif text-lg font-bold text-ivory-50">Stay Summary</h3>
                </div>
                <Badge variant="gold" size="sm">
                  PARAMOUNT
                </Badge>
              </div>

              {/* Selected Suite Preview Card */}
              {selectedRoom ? (
                <div className="p-3.5 rounded-xl bg-navy-900/90 border border-navy-800 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-gold-400">
                        Room {selectedRoom.roomNumber}
                      </span>
                      <h4 className="font-serif text-sm font-bold text-ivory-50">
                        {selectedRoom.category}
                      </h4>
                    </div>
                    <span className="text-xs font-semibold text-gold-400">
                      {formatCurrency(selectedRoom.nightlyRate)}/n
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-ivory-300">
                    <span>{selectedRoom.bedConfiguration}</span>
                    <span>&bull;</span>
                    <span>Max {selectedRoom.capacity} Guests</span>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-navy-900/90 border border-navy-800 text-xs text-ivory-400 text-center">
                  Please choose a suite from the catalog
                </div>
              )}

              {/* Itinerary Dates */}
              <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-navy-800/80">
                <div>
                  <span className="text-ivory-400 block text-[10px] uppercase font-semibold">Check-In</span>
                  <strong className="text-ivory-100 font-medium">{formatDate(checkInDate)}</strong>
                </div>
                <div>
                  <span className="text-ivory-400 block text-[10px] uppercase font-semibold">Check-Out</span>
                  <strong className="text-ivory-100 font-medium">{formatDate(checkOutDate)}</strong>
                </div>
                <div>
                  <span className="text-ivory-400 block text-[10px] uppercase font-semibold">Duration</span>
                  <span className="text-ivory-200">{nights} {nights === 1 ? 'Night' : 'Nights'}</span>
                </div>
                <div>
                  <span className="text-ivory-400 block text-[10px] uppercase font-semibold">Guests</span>
                  <span className="text-ivory-200">{totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'}</span>
                </div>
              </div>

              {/* Itemized Price Breakdown */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-ivory-300">
                  <span>Room Charge ({nights}n):</span>
                  <span>{formatCurrency(roomSubtotal)}</span>
                </div>

                {selectedAddons.map((addon) => {
                  const cost =
                    addon.priceType === 'per_night_guest'
                      ? addon.price * nights * totalGuests
                      : addon.price;
                  return (
                    <div key={addon.id} className="flex justify-between text-ivory-300">
                      <span className="truncate max-w-[180px]">{addon.name}:</span>
                      <span>+{formatCurrency(cost)}</span>
                    </div>
                  );
                })}

                <div className="flex justify-between text-ivory-300">
                  <span>Occupancy Tax (10%):</span>
                  <span>{formatCurrency(tax)}</span>
                </div>

                <div className="pt-2 border-t border-navy-800 flex justify-between items-baseline">
                  <span className="font-semibold text-ivory-100">Grand Total:</span>
                  <span className="font-serif text-lg font-bold text-gold-400">
                    {formatCurrency(grandTotal)}
                  </span>
                </div>

                <div className="pt-2 border-t border-navy-800 space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-gold-300">Amount Due Now:</span>
                    <strong className="font-serif text-base font-bold text-gold-400">
                      {formatCurrency(amountDueNow)}
                    </strong>
                  </div>
                  {depositChoice === 'deposit' && balanceDueLater > 0 && (
                    <div className="flex justify-between text-[11px] text-ivory-400">
                      <span>Due Upon Arrival:</span>
                      <span>{formatCurrency(balanceDueLater)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Validation Alert Box */}
              {Object.keys(formErrors).length > 0 && (
                <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-xs text-rose-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-rose-300">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Please complete required fields:</span>
                  </div>
                  <ul className="list-disc list-inside text-[11px] space-y-0.5 text-rose-200">
                    {formErrors.dates && <li>{formErrors.dates}</li>}
                    {formErrors.room && <li>{formErrors.room}</li>}
                    {formErrors.firstName && <li>Guest First Name</li>}
                    {formErrors.lastName && <li>Guest Last Name</li>}
                    {formErrors.email && <li>Guest Email</li>}
                    {formErrors.phone && <li>Guest Mobile Phone</li>}
                  </ul>
                </div>
              )}

              {/* Single Primary Action Button */}
              <div className="space-y-3 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedRoom}
                  className="w-full min-h-[48px] py-3.5 px-6 rounded-xl font-bold text-sm text-charcoal-950 bg-gradient-to-r from-gold-400 via-gold-500 to-gold-600 hover:from-gold-300 hover:via-gold-400 hover:to-gold-500 disabled:opacity-50 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-charcoal-950" />
                      <span>{submitStageText || 'Processing Reservation...'}</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm &amp; Reserve Room</span>
                      <span>&bull;</span>
                      <span className="font-mono">{formatCurrency(amountDueNow)}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {/* Trust Badges */}
                <div className="space-y-1.5 text-center text-[10px] text-ivory-400 pt-1">
                  <div className="flex items-center justify-center gap-3">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-gold-400" />
                      Dynamic Keycard Issued
                    </span>
                    <span className="flex items-center gap-1">
                      <Lock className="w-3 h-3 text-gold-400" />
                      256-Bit SSL Demo
                    </span>
                  </div>
                  <p>Immediate digital receipt &amp; instant access to Guest Mobile Portal</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function BookingEnginePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 py-16 px-4 max-w-5xl mx-auto w-full flex items-center justify-center">
          <div className="flex items-center gap-3 text-stone-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-gold-600" />
            <span>Loading single-step booking sanctuary...</span>
          </div>
        </div>
      }
    >
      <BookingEngineContent />
    </Suspense>
  );
}
