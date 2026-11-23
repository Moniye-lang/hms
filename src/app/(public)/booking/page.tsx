'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useHotelStore } from '@/store';
import { BookingProgressBar } from '@/components/booking/BookingProgressBar';
import { Step1Dates } from '@/components/booking/Step1Dates';
import { Step2Guests } from '@/components/booking/Step2Guests';
import { Step3RoomSelect } from '@/components/booking/Step3RoomSelect';
import { Step4Addons, AVAILABLE_ADDONS } from '@/components/booking/Step4Addons';
import { Step5GuestInfo, type GuestInfoData } from '@/components/booking/Step5GuestInfo';
import { Step6Review } from '@/components/booking/Step6Review';
import { Step7Payment } from '@/components/booking/Step7Payment';
import { Step8Confirmation } from '@/components/booking/Step8Confirmation';
import { getTodayDateString, getTomorrowDateString, calculateNights } from '@/lib/dateUtils';
import { generateUniqueAccessCode } from '@/lib/accessCode';
import type { Reservation, PaymentMethod, PaymentStatus } from '@/store/types';

const STEP_LABELS = [
  'Dates',
  'Guests',
  'Suite',
  'Add-Ons',
  'Guest Info',
  'Review',
  'Payment',
  'Confirmed',
];

export default function BookingEnginePage() {
  const searchParams = useSearchParams();
  const rooms = useHotelStore((state) => state.rooms);
  const reservations = useHotelStore((state) => state.reservations);
  const createReservation = useHotelStore((state) => state.createReservation);

  // Wizard state
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Step 1: Dates
  const [checkInDate, setCheckInDate] = useState<string>(getTodayDateString());
  const [checkOutDate, setCheckOutDate] = useState<string>(getTomorrowDateString());

  // Step 2: Guests
  const [adults, setAdults] = useState<number>(2);
  const [childrenCount, setChildrenCount] = useState<number>(0);

  // Step 3: Room selection
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');

  // Step 4: Add-ons
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  // Step 5: Guest info
  const [guestInfo, setGuestInfo] = useState<GuestInfoData>({
    title: 'Mr.',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    specialRequests: '',
  });

  // Step 6: Review & Deposit Choice
  const [depositChoice, setDepositChoice] = useState<'full' | 'deposit'>('full');

  // Step 8: Confirmed reservation & access code
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);
  const [issuedAccessCode, setIssuedAccessCode] = useState<string>('');

  // Read URL query params on mount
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
        setAdults(Math.min(6, parsedGuests));
      }
    }
    if (qRoomId) {
      const foundRoom = rooms.find((r) => r.id === qRoomId || r.roomNumber === qRoomId);
      if (foundRoom) {
        setSelectedRoomId(foundRoom.id);
        // Jump directly to Step 3 or 4 if dates & room provided
        if (qCheckIn && qCheckOut) {
          setCurrentStep(3);
        }
      }
    }
  }, [searchParams, rooms]);

  const totalGuests = adults + childrenCount;
  const nights = calculateNights(checkInDate, checkOutDate);
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];

  const handleToggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGuestInfoChange = (field: keyof GuestInfoData, val: string) => {
    setGuestInfo((prev) => ({ ...prev, [field]: val }));
  };

  // Compute financial totals
  const roomSubtotal = (selectedRoom?.nightlyRate || 220) * nights;
  const selectedAddons = AVAILABLE_ADDONS.filter((a) => selectedAddonIds.includes(a.id));
  const addonsTotal = selectedAddons.reduce((sum, a) => {
    const cost = a.priceType === 'per_night_guest' ? a.price * nights * totalGuests : a.price;
    return sum + cost;
  }, 0);
  const taxableTotal = roomSubtotal + addonsTotal;
  const tax = Math.round(taxableTotal * 0.1 * 100) / 100;
  const grandTotal = taxableTotal + tax;
  const depositAmount = Math.min(500, Math.round(grandTotal * 0.25));
  const amountToPay = depositChoice === 'full' ? grandTotal : depositAmount;

  // Handle Payment completion in Step 7 -> Transition to Step 8
  const handlePaymentComplete = (method: PaymentMethod) => {
    // Generate guaranteed 6-character alternating access code LNLNLN
    const accessCode = generateUniqueAccessCode(reservations);
    const reference = `RES-${Date.now().toString().slice(-6)}`;
    const depositPaid = amountToPay;
    const paymentStatus: PaymentStatus =
      depositPaid >= grandTotal ? 'paid' : 'partially_paid';

    const newRes = createReservation({
      reference,
      guestId: `guest-${Date.now().toString().slice(-4)}`,
      guestName: `${guestInfo.firstName} ${guestInfo.lastName}`.trim() || 'Guest',
      guestEmail: guestInfo.email || 'guest@paramount.demo',
      guestPhone: guestInfo.phone || '+1 (555) 000-0000',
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
    setCurrentStep(8);
  };

  return (
    <div className="flex-1 py-10 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full">
      {/* Interactive Progress Bar */}
      <BookingProgressBar
        currentStep={currentStep}
        totalSteps={STEP_LABELS.length}
        stepLabels={STEP_LABELS}
      />

      {/* Step Views */}
      {currentStep === 1 && (
        <Step1Dates
          checkInDate={checkInDate}
          checkOutDate={checkOutDate}
          onDatesChange={(cIn, cOut) => {
            setCheckInDate(cIn);
            setCheckOutDate(cOut);
          }}
          onNext={() => setCurrentStep(2)}
        />
      )}

      {currentStep === 2 && (
        <Step2Guests
          adults={adults}
          childrenCount={childrenCount}
          onAdultsChange={setAdults}
          onChildrenChange={setChildrenCount}
          onBack={() => setCurrentStep(1)}
          onNext={() => setCurrentStep(3)}
        />
      )}

      {currentStep === 3 && (
        <Step3RoomSelect
          checkInDate={checkInDate}
          checkOutDate={checkOutDate}
          totalGuests={totalGuests}
          selectedRoomId={selectedRoomId}
          onSelectRoom={(id) => setSelectedRoomId(id)}
          onBack={() => setCurrentStep(2)}
          onNext={() => setCurrentStep(4)}
        />
      )}

      {currentStep === 4 && (
        <Step4Addons
          selectedAddonIds={selectedAddonIds}
          nights={nights}
          totalGuests={totalGuests}
          onToggleAddon={handleToggleAddon}
          onBack={() => setCurrentStep(3)}
          onNext={() => setCurrentStep(5)}
        />
      )}

      {currentStep === 5 && (
        <Step5GuestInfo
          data={guestInfo}
          onChange={handleGuestInfoChange}
          onBack={() => setCurrentStep(4)}
          onNext={() => setCurrentStep(6)}
        />
      )}

      {currentStep === 6 && selectedRoom && (
        <Step6Review
          room={selectedRoom}
          checkInDate={checkInDate}
          checkOutDate={checkOutDate}
          nights={nights}
          totalGuests={totalGuests}
          selectedAddonIds={selectedAddonIds}
          guestInfo={guestInfo}
          depositChoice={depositChoice}
          onDepositChoiceChange={setDepositChoice}
          onBack={() => setCurrentStep(5)}
          onNext={() => setCurrentStep(7)}
        />
      )}

      {currentStep === 7 && (
        <Step7Payment
          amountToPay={amountToPay}
          onPaymentComplete={handlePaymentComplete}
          onBack={() => setCurrentStep(6)}
        />
      )}

      {currentStep === 8 && confirmedReservation && selectedRoom && (
        <Step8Confirmation
          reservation={confirmedReservation}
          room={selectedRoom}
          accessCode={issuedAccessCode}
        />
      )}
    </div>
  );
}
