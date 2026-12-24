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
  Copy,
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

const BOOKING_TIERS = [
  {
    id: 'classic',
    name: 'Classic Room',
    roomTypeId: 'rt-standard',
    originalRate: 45000,
    rate: 40500,
    capacity: 2,
    bedConfiguration: '1 King Bed',
    image: '/IMG_0674.JPG',
    match: (r: { nightlyRate: number }) => r.nightlyRate <= 45000,
  },
  {
    id: 'deluxe',
    name: 'Deluxe Room',
    roomTypeId: 'rt-executive',
    originalRate: 55000,
    rate: 49500,
    capacity: 2,
    bedConfiguration: '1 King Bed',
    image: '/IMG_0812.JPG',
    match: (r: { nightlyRate: number }) => r.nightlyRate > 45000 && r.nightlyRate <= 55000,
  },
  {
    id: 'executive',
    name: 'Executive Suite',
    roomTypeId: 'rt-grand',
    originalRate: 65000,
    rate: 58500,
    capacity: 3,
    bedConfiguration: '1 California King & Lounge',
    image: '/IMG_0777.JPG',
    match: (r: { nightlyRate: number }) => r.nightlyRate > 55000 && r.nightlyRate <= 60500,
  },
  {
    id: 'balcony',
    name: 'Balcony Suite',
    roomTypeId: 'rt-apartment',
    originalRate: 70000,
    rate: 63000,
    capacity: 4,
    bedConfiguration: '1 Super King & Balcony View',
    image: '/IMG_0697.JPG',
    match: (r: { nightlyRate: number }) => r.nightlyRate > 60500,
  },
] as const;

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
  const [depositChoice] = useState<'full'>('full');
  const [paymentMethod] = useState<PaymentMethod>('bank_transfer');

  // Submission & Confirmation View
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitStageText, setSubmitStageText] = useState<string>('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);
  const [issuedAccessCode, setIssuedAccessCode] = useState<string>('');
  const [manageBookingUrl, setManageBookingUrl] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'account' | 'amount' | null>(null);

  const handleCopyTransferField = (field: 'account' | 'amount', value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    }
  };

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

  // Compute live availability per room (must be marked AVAILABLE by staff AND have no date overlap)
  const roomsWithAvailability = useMemo(() => {
    return candidateRooms.map((room) => {
      const isAvailable =
        room.occupancyStatus === 'AVAILABLE' &&
        isRoomAvailable(room.id, checkInDate, checkOutDate, reservations);
      return {
        room,
        isAvailable,
      };
    });
  }, [candidateRooms, checkInDate, checkOutDate, reservations]);

  // Build the 4 canonical booking tiers with all available rooms per tier
  const tiersWithAvailability = useMemo(() => {
    return BOOKING_TIERS.map((tier) => {
      const availableRooms = roomsWithAvailability
        .filter((item) => item.isAvailable && tier.match(item.room))
        .map((item) => item.room);
      return {
        tier,
        availableRooms,
        assignedRoom: availableRooms[0] || null,
        isAvailable: availableRooms.length > 0 && tier.capacity >= totalGuests,
      };
    });
  }, [roomsWithAvailability, totalGuests]);

  const activeTierEntry = useMemo(() => {
    if (!selectedRoomId) return null;
    return (
      tiersWithAvailability.find((entry) =>
        entry.availableRooms.some((r) => r.id === selectedRoomId)
      ) || null
    );
  }, [tiersWithAvailability, selectedRoomId]);

  const availableCount = tiersWithAvailability.filter((t) => t.isAvailable).length;

  // Selected Room Details (null until user chooses a room or passes ?roomId=)
  const selectedRoom = useMemo(() => {
    if (!selectedRoomId || !activeTierEntry) return null;
    const base = rooms.find((r) => r.id === selectedRoomId) || null;
    if (!base) return null;
    return {
      ...base,
      nightlyRate: activeTierEntry.tier.rate,
    };
  }, [rooms, selectedRoomId, activeTierEntry]);

  // Clear selection if the chosen room is no longer available for updated dates/guests
  useEffect(() => {
    if (!selectedRoomId) return;
    const isStillValid = tiersWithAvailability.some(
      (entry) =>
        entry.isAvailable && entry.availableRooms.some((r) => r.id === selectedRoomId)
    );
    if (!isStillValid) {
      setSelectedRoomId('');
    }
  }, [tiersWithAvailability, selectedRoomId]);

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
  const grandTotal = roomSubtotal + addonsTotal;
  const amountDueNow = grandTotal;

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
    setSubmitStageText('Verifying live availability & creating reservation...');

    const roomTypeId = activeTierEntry?.tier.roomTypeId || 'rt-standard';
    const fullGuestName = `${guestInfo.title} ${guestInfo.firstName} ${guestInfo.lastName}`.trim();

    fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomTypeId,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        guestsCount: totalGuests,
        guestName: fullGuestName,
        guestEmail: guestInfo.email,
        guestPhone: guestInfo.phone,
        specialRequests: guestInfo.specialRequests || undefined,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Unable to complete booking.');
        }
        return data;
      })
      .then((data) => {
        const accessCode = generateUniqueAccessCode(reservations);
        const reference = data.booking?.reference || `HX-${Date.now().toString().slice(-5)}`;
        const newRes = createReservation({
          reference,
          guestId: `guest-${Date.now().toString().slice(-4)}`,
          guestName: fullGuestName,
          guestEmail: guestInfo.email,
          guestPhone: guestInfo.phone,
          roomId: selectedRoom.id,
          roomNumber: selectedRoom.roomNumber,
          roomCategory: selectedRoom.category,
          checkInDate,
          checkOutDate,
          numberOfGuests: totalGuests,
          totalAmount: data.booking?.totalPrice ?? grandTotal,
          depositPaid: data.booking?.totalPrice ?? amountDueNow,
          paymentStatus: 'paid',
          status: 'pending',
          bookingSource: 'direct_web',
          specialRequests: guestInfo.specialRequests,
          accessCode,
        });

        setConfirmedReservation(newRes);
        setIssuedAccessCode(accessCode);
        setManageBookingUrl(
          data.manageUrl || (data.manageToken ? `/manage?token=${data.manageToken}` : '')
        );
        setIsSubmitting(false);
        setIsConfirmed(true);

        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      })
      .catch((err: any) => {
        setIsSubmitting(false);
        setFormErrors({ room: err.message || 'Booking failed. Please try again.' });
      });
  };

  // Reset to form to make another reservation
  const handleResetForm = () => {
    setIsConfirmed(false);
    setConfirmedReservation(null);
    setIssuedAccessCode('');
    setManageBookingUrl('');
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
          manageUrl={manageBookingUrl}
          onBookAnother={handleResetForm}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Brand Header & Headline */}
      <div className="mb-8 sm:mb-10 text-center max-w-2xl mx-auto space-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
          Direct Reservation · Elewuro, Akobo, Ibadan
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">
          Reserve Your Stay
        </h1>
        <p className="text-xs sm:text-sm text-[#475569] font-light leading-relaxed">
          Transparent nightly rates with complimentary breakfast, free swimming, free Wi-Fi, and instant confirmation.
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
                  : 'border-[#E5D8B0]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5D8B0]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#1E293B] text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                    1
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
                      Stay Dates &amp; Guests
                    </h2>
                    <p className="text-xs text-[#475569]">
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
                <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formErrors.dates}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                {/* Check-In Date */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Check-In Date *
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={checkInDate}
                      min={getTodayDateString()}
                      onChange={(e) => handleCheckInChange(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500"
                    />
                  </div>
                  <span className="text-xs text-[#64748B] block">Check-in from 12:00 PM</span>
                </div>

                {/* Check-Out Date */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Check-Out Date *
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={checkOutDate}
                      min={checkInDate || getTodayDateString()}
                      onChange={(e) => handleCheckOutChange(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500"
                    />
                  </div>
                  <span className="text-xs text-[#64748B] block">Check-out by 12:00 PM</span>
                </div>

                {/* Adults Stepper */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Adults (Age 13+)
                  </label>
                  <div className="flex items-center justify-between min-h-[44px] px-4 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7]">
                    <span className="text-sm font-semibold text-[#1E293B]">
                      {adults} {adults === 1 ? 'Adult' : 'Adults'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAdults((prev) => Math.max(1, prev - 1))}
                        disabled={adults <= 1}
                        className="w-8 h-8 rounded-lg bg-white border border-[#E5D8B0] hover:border-gold-500 text-[#1E293B] disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
                        aria-label="Decrease adults"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdults((prev) => Math.min(6, prev + 1))}
                        disabled={adults >= 6}
                        className="w-8 h-8 rounded-lg bg-white border border-[#E5D8B0] hover:border-gold-500 text-[#1E293B] disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
                        aria-label="Increase adults"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Children Stepper */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Children (Age 0-12)
                  </label>
                  <div className="flex items-center justify-between min-h-[44px] px-4 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7]">
                    <span className="text-sm font-semibold text-[#1E293B]">
                      {childrenCount} {childrenCount === 1 ? 'Child' : 'Children'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChildrenCount((prev) => Math.max(0, prev - 1))}
                        disabled={childrenCount <= 0}
                        className="w-8 h-8 rounded-lg bg-white border border-[#E5D8B0] hover:border-gold-500 text-[#1E293B] disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
                        aria-label="Decrease children"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => setChildrenCount((prev) => Math.min(4, prev + 1))}
                        disabled={childrenCount >= 4}
                        className="w-8 h-8 rounded-lg bg-white border border-[#E5D8B0] hover:border-gold-500 text-[#1E293B] disabled:opacity-40 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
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
                  : 'border-[#E5D8B0]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5D8B0]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#1E293B] text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                    2
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
                      Select Your Suite
                    </h2>
                    <p className="text-xs text-[#475569]">
                      Live availability verified against existing reservations.
                    </p>
                  </div>
                </div>
                <Badge variant="gold" size="sm">
                  {availableCount} Available for Selected Dates
                </Badge>
              </div>

              {formErrors.room && (
                <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formErrors.room}</span>
                </div>
              )}

              {/* 4 Suite Category Cards (Matches Rooms & Suites + Pricing Section) */}
              <div className="divide-y divide-[#E5D8B0]/70 border border-[#E5D8B0] rounded-xl overflow-hidden bg-white mt-4">
                {tiersWithAvailability.map(({ tier, availableRooms, assignedRoom, isAvailable }) => {
                  const isSelected = Boolean(activeTierEntry?.tier.id === tier.id);
                  const tierTotal = tier.rate * nights;

                  return (
                    <div
                      key={tier.id}
                      onClick={() => {
                        if (isAvailable && assignedRoom) {
                          if (!isSelected) {
                            setSelectedRoomId(assignedRoom.id);
                          }
                          if (formErrors.room) setFormErrors((prev) => ({ ...prev, room: '' }));
                        }
                      }}
                      className={`p-4 flex flex-col gap-3 transition-colors ${
                        !isAvailable
                          ? 'bg-[#FBF5DF]/60 opacity-55 cursor-not-allowed'
                          : isSelected
                          ? 'bg-[#FBF5DF] cursor-pointer'
                          : 'hover:bg-[#FDF8E7] cursor-pointer'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-20 h-14 rounded-lg overflow-hidden bg-[#1E293B] border border-[#E5D8B0] shrink-0">
                            <img
                              src={tier.image}
                              alt={tier.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm sm:text-base font-bold text-[#1E293B]">
                                {tier.name}
                              </h3>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#1E293B] text-[#E5C158]">
                                10% Off
                              </span>
                            </div>
                            <p className="text-xs text-[#475569]">
                              {tier.bedConfiguration} &bull; Up to {tier.capacity} guests
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E5D8B0]/60">
                          <div className="text-left sm:text-right min-w-0">
                            <span className="text-[11px] line-through text-[#64748B] block">
                              {formatCurrency(tier.originalRate)}
                            </span>
                            <div className="flex items-baseline sm:justify-end gap-1 flex-wrap">
                              <span className="text-sm sm:text-base font-bold text-[#1E293B]">
                                {formatCurrency(tier.rate)}
                              </span>
                              <span className="text-xs font-normal text-[#475569]">/night</span>
                            </div>
                            <span className="text-xs text-[#475569] block">
                              {formatCurrency(tierTotal)} total ({nights} {nights === 1 ? 'night' : 'nights'})
                            </span>
                          </div>

                          {isAvailable && assignedRoom ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedRoomId(isSelected ? '' : assignedRoom.id);
                                if (formErrors.room) setFormErrors((prev) => ({ ...prev, room: '' }));
                              }}
                              className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
                                isSelected
                                  ? 'bg-[#1E293B] text-[#E5C158] shadow-xs'
                                  : 'bg-[#FBF5DF] border border-[#E5D8B0] text-[#1E293B] hover:bg-[#1E293B] hover:text-[#FDF8E7]'
                              }`}
                            >
                              {isSelected ? 'Selected' : 'Select'}
                            </button>
                          ) : (
                            <span className="text-xs text-rose-600 font-semibold px-2 shrink-0">
                              {tier.capacity < totalGuests ? `Max ${tier.capacity} guests` : 'Reserved'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Specific Room Picker when this category is selected */}
                      {isSelected && availableRooms.length > 0 && (
                        <div
                          className="pt-3 border-t border-[#E5D8B0]/70 flex flex-wrap items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] mr-1">
                            Pick Room:
                          </span>
                          {availableRooms.map((rm) => {
                            const rmSelected = rm.id === selectedRoomId;
                            const displayLabel = rm.roomNumber.replace(/^Apt\s*/i, 'Balcony ');
                            return (
                              <button
                                key={rm.id}
                                type="button"
                                onClick={() => setSelectedRoomId(rm.id)}
                                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                  rmSelected
                                    ? 'bg-[#1E293B] text-[#E5C158] border border-[#1E293B]'
                                    : 'bg-white text-[#1E293B] border border-[#E5D8B0] hover:border-[#1E293B]'
                                }`}
                              >
                                Room {displayLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}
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
                  : 'border-[#E5D8B0]'
              }`}
            >
              <div className="flex items-center gap-2.5 pb-4 border-b border-[#E5D8B0]/60">
                <div className="w-8 h-8 rounded-xl bg-[#1E293B] text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                  4
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-[#1E293B]">
                    Primary Guest Details
                  </h2>
                  <p className="text-sm text-[#475569]">
                    Registered guest contact for reservation confirmation and dynamic access key delivery.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-6 gap-4 pt-4">
                {/* Title */}
                <div className="sm:col-span-1 space-y-1.5">
                  <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                    Title
                  </label>
                  <select
                    value={guestInfo.title}
                    onChange={(e) => handleGuestInfoChange('title', e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] text-sm sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-xs"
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
                  <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tunde"
                    value={guestInfo.firstName}
                    onChange={(e) => handleGuestInfoChange('firstName', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.firstName
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.firstName && (
                    <span className="text-sm text-rose-600 block">{formErrors.firstName}</span>
                  )}
                </div>

                {/* Last Name */}
                <div className="sm:col-span-3 space-y-1.5">
                  <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Adeyemi"
                    value={guestInfo.lastName}
                    onChange={(e) => handleGuestInfoChange('lastName', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.lastName
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.lastName && (
                    <span className="text-sm text-rose-600 block">{formErrors.lastName}</span>
                  )}
                </div>

                {/* Email Address */}
                <div className="sm:col-span-3 space-y-1.5">
                  <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. tunde.adeyemi@gmail.com"
                    value={guestInfo.email}
                    onChange={(e) => handleGuestInfoChange('email', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.email
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.email && (
                    <span className="text-sm text-rose-600 block">{formErrors.email}</span>
                  )}
                </div>

                {/* Mobile Phone */}
                <div className="sm:col-span-3 space-y-1.5">
                  <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                    Mobile Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. +234 803 123 4567"
                    value={guestInfo.phone}
                    onChange={(e) => handleGuestInfoChange('phone', e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm sm:text-sm font-medium focus:outline-none focus:ring-2 shadow-xs ${
                      formErrors.phone
                        ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500'
                        : 'border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] focus:ring-gold-500'
                    }`}
                  />
                  {formErrors.phone && (
                    <span className="text-sm text-rose-600 block">{formErrors.phone}</span>
                  )}
                </div>

                {/* Special Requests */}
                <div className="sm:col-span-6 space-y-1.5">
                  <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                    Special Requests or Arrival Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Late night arrival after 10 PM, feather-free pillows requested."
                    value={guestInfo.specialRequests}
                    onChange={(e) => handleGuestInfoChange('specialRequests', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] text-sm sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-xs"
                  />
                </div>
              </div>
            </section>

            {/* ======================================================== */}
            {/* SECTION 5: PAYMENT & DEPOSIT ALLOCATION */}
            {/* ======================================================== */}
            <section className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#E5D8B0] space-y-5">
              <div className="flex items-center gap-2.5 pb-4 border-b border-[#E5D8B0]/60">
                <div className="w-8 h-8 rounded-xl bg-[#1E293B] text-gold-400 flex items-center justify-center font-bold text-sm shadow-xs">
                  5
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-[#1E293B]">
                    Payment Method &amp; Settlement
                  </h2>
                  <p className="text-sm text-[#475569]">
                    Full payment via bank transfer is required to confirm your reservation.
                  </p>
                </div>
              </div>

              {/* Full Payment Summary */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                  Settlement Amount
                </label>
                <div className="p-4 rounded-xl border border-[#D4AF37] bg-gold-50/40 ring-1 ring-[#D4AF37] shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#1E293B]">Full Payment Required</span>
                    <span className="font-serif font-bold text-sm text-gold-800">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                  <p className="text-sm text-[#475569] mt-1">
                    100% room rate and selected add-ons settled upfront via bank transfer. All rates are tax-inclusive.
                  </p>
                </div>
              </div>

              {/* Payment Method Tabs */}
              <div className="space-y-2 pt-2">
                <label className="block text-sm font-semibold uppercase tracking-wider text-[#1E293B]">
                  Payment Method
                </label>
                <div className="p-3.5 rounded-xl border border-[#D4AF37] bg-gold-50/30 ring-1 ring-[#D4AF37] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Building2 className="w-4 h-4 text-gold-700" />
                    <div>
                      <span className="block text-sm font-semibold text-[#1E293B]">Bank Transfer Only</span>
                      <span className="block text-sm text-[#475569]">Direct Naira (NGN) Bank Transfer</span>
                    </div>
                  </div>
                  <Badge variant="gold" size="sm">
                    Required
                  </Badge>
                </div>
              </div>

              {/* Bank Transfer Instructions */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5D8B0]/70">
                  <span className="text-base sm:text-lg font-bold text-[#1E293B] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-gold-700 shrink-0" />
                    <span>Bank Transfer Details</span>
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1E293B] text-[#E5C158] whitespace-nowrap shrink-0">
                    NGN Transfer
                  </span>
                </div>

                <div className="space-y-3.5 text-sm sm:text-base text-[#334155]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="text-xs sm:text-sm font-medium text-[#475569]">Account Name</span>
                    <strong className="text-base sm:text-lg font-bold text-[#1E293B]">
                      Paramount Place Hospitality Ltd
                    </strong>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="text-xs sm:text-sm font-medium text-[#475569]">Bank</span>
                    <span className="text-base sm:text-lg font-semibold text-[#1E293B]">
                      Zenith Bank Plc
                    </span>
                  </div>

                  {/* Copyable Account Number */}
                  <div className="p-3.5 rounded-xl bg-white border border-[#E5D8B0] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-[#475569]">
                        Account Number
                      </span>
                      <span className="font-mono text-lg sm:text-xl font-bold tracking-wider text-[#1E293B]">
                        1019283746
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyTransferField('account', '1019283746')}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                        copiedField === 'account'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#1E293B] hover:bg-[#334155] text-[#E5C158]'
                      }`}
                    >
                      {copiedField === 'account' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Copyable Transfer Amount */}
                  <div className="p-3.5 rounded-xl bg-white border border-[#E5D8B0] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-[#475569]">
                        Amount to Transfer
                      </span>
                      <span className="font-mono text-lg sm:text-xl font-bold text-gold-800">
                        {formatCurrency(grandTotal)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={grandTotal <= 0}
                      onClick={() =>
                        handleCopyTransferField('amount', String(Math.round(grandTotal)))
                      }
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 ${
                        copiedField === 'amount'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#1E293B] hover:bg-[#334155] text-[#E5C158]'
                      }`}
                    >
                      {copiedField === 'amount' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-sm text-[#475569] flex items-start gap-2 pt-2 border-t border-[#E5D8B0]/70">
                  <Info className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
                  <span>
                    Please transfer the exact amount above. Confirmation instantly issues your booking reference and access code.
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* ======================================================== */}
          {/* RIGHT COLUMN: STICKY ORDER SUMMARY & PRIMARY SUBMISSION */}
          {/* ======================================================== */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="bg-[#1E293B] text-ivory-100 rounded-2xl p-6 border border-gold-500/30 shadow-xl space-y-6 relative overflow-hidden max-h-[calc(100vh-7rem)] overflow-y-auto">
              <div className="absolute top-0 right-0 -mr-8 -mt-8 w-36 h-36 bg-gold-500/10 rounded-full blur-2xl" />

              {/* Sidebar Header */}
              <div className="relative z-10 flex items-center justify-between pb-4 border-b border-navy-800">
                <div>
                  <span className="text-sm font-bold tracking-widest uppercase text-gold-400 block">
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
                      <span className="text-sm font-mono font-bold text-gold-400">
                        Room {selectedRoom.roomNumber}
                      </span>
                      <h4 className="font-serif text-sm font-bold text-ivory-50">
                        {selectedRoom.category}
                      </h4>
                    </div>
                    <span className="text-sm font-semibold text-gold-400">
                      {formatCurrency(selectedRoom.nightlyRate)}/n
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-ivory-300">
                    <span>{selectedRoom.bedConfiguration}</span>
                    <span>&bull;</span>
                    <span>Max {selectedRoom.capacity} Guests</span>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-navy-900/90 border border-navy-800 text-sm text-ivory-400 text-center">
                  Please choose a suite from the catalog
                </div>
              )}

              {/* Itinerary Dates */}
              <div className="grid grid-cols-2 gap-2 text-sm py-2 border-y border-navy-800/80">
                <div>
                  <span className="text-ivory-400 block text-sm uppercase font-semibold">Check-In</span>
                  <strong className="text-ivory-100 font-medium">{formatDate(checkInDate)}</strong>
                </div>
                <div>
                  <span className="text-ivory-400 block text-sm uppercase font-semibold">Check-Out</span>
                  <strong className="text-ivory-100 font-medium">{formatDate(checkOutDate)}</strong>
                </div>
                <div>
                  <span className="text-ivory-400 block text-sm uppercase font-semibold">Duration</span>
                  <span className="text-ivory-200">{nights} {nights === 1 ? 'Night' : 'Nights'}</span>
                </div>
                <div>
                  <span className="text-ivory-400 block text-sm uppercase font-semibold">Guests</span>
                  <span className="text-ivory-200">{totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'}</span>
                </div>
              </div>

              {/* Itemized Price Breakdown */}
              <div className="space-y-2 text-sm">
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

                <div className="pt-2 border-t border-navy-800 flex justify-between items-baseline">
                  <span className="font-semibold text-ivory-100">Grand Total:</span>
                  <span className="font-serif text-lg font-bold text-gold-400">
                    {formatCurrency(grandTotal)}
                  </span>
                </div>

                <div className="pt-2 border-t border-navy-800 space-y-1">
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-bold text-gold-300">Amount Due Now:</span>
                    <strong className="font-serif text-base font-bold text-gold-400">
                      {formatCurrency(amountDueNow)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Validation Alert Box */}
              {Object.keys(formErrors).length > 0 && (
                <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-sm text-rose-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-rose-300">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Please complete required fields:</span>
                  </div>
                  <ul className="list-disc list-inside text-sm space-y-0.5 text-rose-200">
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
                <div className="space-y-1.5 text-center text-sm text-ivory-400 pt-1">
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
