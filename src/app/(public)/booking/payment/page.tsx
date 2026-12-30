'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LazyImg } from '@/components/ui/LazyImage';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { generateUniqueAccessCode } from '@/lib/accessCode';
import type { RoomCategory } from '@/store/types';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  Check,
  Copy,
  Info,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserCheck,
  AlertCircle,
} from 'lucide-react';

export interface BookingDraft {
  roomId: string;
  roomNumber: string;
  roomCategory: RoomCategory;
  tierName: string;
  roomTypeId: string;
  tierImage: string;
  bedConfiguration: string;
  capacity: number;
  nightlyRate: number;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  childrenCount: number;
  totalGuests: number;
  roomSubtotal: number;
  addons: Array<{ id: string; name: string; cost: number }>;
  addonsTotal: number;
  grandTotal: number;
  guestInfo: {
    title: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    specialRequests: string;
  };
}

const BANK_NAME = 'Moniepoint';
const ACCOUNT_NAME = 'Paramount Place Integrated Services Reception';
const ACCOUNT_NUMBER = '5367156240';

export default function BookingPaymentPage() {
  const router = useRouter();
  const reservations = useHotelStore((s) => s.reservations);
  const createReservation = useHotelStore((s) => s.createReservation);

  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [copiedField, setCopiedField] = useState<'account' | 'amount' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Always jump back to top when landing on /booking/payment
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [hydrated]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = sessionStorage.getItem('paramount_booking_draft');
      if (raw) {
        setDraft(JSON.parse(raw) as BookingDraft);
      }
    } catch {
      setDraft(null);
    } finally {
      setHydrated(true);
    }
  }, []);

  const handleCopy = (field: 'account' | 'amount', value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!draft || isSubmitting) return;
    setError('');
    setIsSubmitting(true);

    const fullGuestName =
      `${draft.guestInfo.title} ${draft.guestInfo.firstName} ${draft.guestInfo.lastName}`.trim();

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: draft.roomTypeId,
          roomNumber: draft.roomNumber,
          checkIn: draft.checkInDate,
          checkOut: draft.checkOutDate,
          guestsCount: draft.totalGuests,
          guestName: fullGuestName,
          guestEmail: draft.guestInfo.email,
          guestPhone: draft.guestInfo.phone,
          specialRequests: draft.guestInfo.specialRequests || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to submit reservation.');
      }

      const accessCode = generateUniqueAccessCode(reservations);
      const reference = data.booking?.reference || `HX-${Date.now().toString().slice(-5)}`;
      const totalAmount = data.booking?.totalPrice ?? draft.grandTotal;

      createReservation({
        reference,
        guestId: `guest-${Date.now().toString().slice(-4)}`,
        guestName: fullGuestName,
        guestEmail: draft.guestInfo.email,
        guestPhone: draft.guestInfo.phone,
        roomId: draft.roomId,
        roomNumber: draft.roomNumber,
        roomCategory: draft.roomCategory,
        checkInDate: draft.checkInDate,
        checkOutDate: draft.checkOutDate,
        numberOfGuests: draft.totalGuests,
        totalAmount,
        depositPaid: totalAmount,
        paymentStatus: 'pending',
        status: 'pending',
        bookingSource: 'direct_web',
        specialRequests: draft.guestInfo.specialRequests,
        accessCode,
      });

      const confirmationPayload = {
        bookingId: data.booking?.id || '',
        reference,
        accessCode,
        manageToken: data.manageToken || '',
        manageUrl: data.manageUrl || (data.manageToken ? `/manage?token=${data.manageToken}` : ''),
        tierName: draft.tierName,
        roomNumber: draft.roomNumber,
        roomCategory: draft.roomCategory,
        checkInDate: draft.checkInDate,
        checkOutDate: draft.checkOutDate,
        nights: draft.nights,
        totalGuests: draft.totalGuests,
        totalAmount,
        guestName: fullGuestName,
        guestEmail: draft.guestInfo.email,
        guestPhone: draft.guestInfo.phone,
        bankName: BANK_NAME,
        accountName: ACCOUNT_NAME,
      };

      sessionStorage.setItem(
        'paramount_pending_confirmation',
        JSON.stringify(confirmationPayload)
      );
      sessionStorage.removeItem('paramount_booking_draft');

      // Instantly notify any open /room-staff tab in the same browser
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('paramount-new-booking');
          bc.postMessage({ reference });
          bc.close();
        }
      } catch {
        // ignore if unsupported
      }

      const nextParams = new URLSearchParams();
      if (data.manageToken) nextParams.set('token', data.manageToken);
      nextParams.set('ref', reference);
      router.push(`/booking/confirmation?${nextParams.toString()}`);
    } catch (err: any) {
      setError(err.message || 'Could not submit your transfer notice. Please try again.');
      setIsSubmitting(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="flex-1 py-20 px-4 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-gold-700" />
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex-1 py-16 px-4 sm:px-6 max-w-xl mx-auto w-full text-center space-y-5">
        <div className="p-8 rounded-2xl bg-white border border-[#E5D8B0] shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-[#1E293B]">No Active Booking Summary</h1>
          <p className="text-sm text-[#475569]">
            Please select your stay dates, room, and guest details first before proceeding to bank transfer payment.
          </p>
          <Link
            href="/booking"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Room Selection</span>
          </Link>
        </div>
      </div>
    );
  }

  const fullGuestName =
    `${draft.guestInfo.title} ${draft.guestInfo.firstName} ${draft.guestInfo.lastName}`.trim();
  const displayRoomLabel = draft.roomNumber.replace(/^Apt\s*/i, 'Balcony ');

  return (
    <div className="flex-1 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full space-y-8">
      {/* Top Breadcrumb & Title */}
      <div className="space-y-3">
        <Link
          href="/booking"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#475569] hover:text-[#1E293B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Edit Booking Details</span>
        </Link>
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
            Step 2 of 2 &middot; Bank Transfer Settlement
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">
            Review &amp; Complete Payment
          </h1>
          <p className="text-sm text-[#475569]">
            Verify your room summary and contact details below, transfer the exact amount, and click the confirmation button.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Room Summary, Contact Info & Price Breakdown */}
        <div className="lg:col-span-6 space-y-6">
          {/* Room & Stay Summary */}
          <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E5D8B0] shadow-sm space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5D8B0]/70">
              <div className="w-8 h-8 rounded-xl bg-[#1E293B] text-[#E5C158] flex items-center justify-center shrink-0">
                <BedDouble className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-bold text-[#1E293B]">Room &amp; Stay Summary</h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#1E293B] border border-[#E5D8B0] shrink-0">
                <LazyImg
                  src={draft.tierImage}
                  alt={draft.tierName}
                  shimmerTone="dark"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#1E293B] text-[#E5C158]">
                  Room {displayRoomLabel}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-[#1E293B]">
                  {draft.tierName}
                </h3>
                <p className="text-xs sm:text-sm text-[#475569]">
                  {draft.bedConfiguration} &bull; {draft.totalGuests}{' '}
                  {draft.totalGuests === 1 ? 'Guest' : 'Guests'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E5D8B0]/60 text-sm">
              <div className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]/70">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-gold-700" /> Check-In
                </span>
                <strong className="block text-[#1E293B] mt-0.5">
                  {formatDate(draft.checkInDate)}
                </strong>
                <span className="text-xs text-[#64748B]">12:00 PM</span>
              </div>
              <div className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]/70">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-gold-700" /> Check-Out
                </span>
                <strong className="block text-[#1E293B] mt-0.5">
                  {formatDate(draft.checkOutDate)}
                </strong>
                <span className="text-xs text-[#64748B]">12:00 PM</span>
              </div>
            </div>

            {/* Price Breakdown */}
            <div className="pt-3 border-t border-[#E5D8B0]/70 space-y-2 text-sm">
              <div className="flex justify-between text-[#334155]">
                <span>
                  {draft.tierName} ({formatCurrency(draft.nightlyRate)} &times; {draft.nights}{' '}
                  {draft.nights === 1 ? 'night' : 'nights'})
                </span>
                <span className="font-semibold text-[#1E293B]">
                  {formatCurrency(draft.roomSubtotal)}
                </span>
              </div>

              {draft.addons.map((addon) => (
                <div key={addon.id} className="flex justify-between text-[#334155]">
                  <span>{addon.name}</span>
                  <span className="font-semibold text-[#1E293B]">
                    +{formatCurrency(addon.cost)}
                  </span>
                </div>
              ))}

              <div className="pt-3 border-t border-[#E5D8B0] flex items-center justify-between">
                <span className="text-base font-bold text-[#1E293B]">Total Payable</span>
                <span className="font-mono text-xl font-bold text-gold-800">
                  {formatCurrency(draft.grandTotal)}
                </span>
              </div>
            </div>
          </section>

          {/* Guest Contact Info */}
          <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E5D8B0] shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5D8B0]/70">
              <div className="w-8 h-8 rounded-xl bg-[#1E293B] text-[#E5C158] flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-bold text-[#1E293B]">Guest Contact Information</h2>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#475569]">Full Name</span>
                <strong className="text-[#1E293B] text-right">{fullGuestName}</strong>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#475569] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-gold-700" /> Email
                </span>
                <strong className="text-[#1E293B] text-right break-all">
                  {draft.guestInfo.email}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#475569] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-gold-700" /> Mobile Phone
                </span>
                <strong className="text-[#1E293B] text-right">{draft.guestInfo.phone}</strong>
              </div>
              {draft.guestInfo.specialRequests && (
                <div className="pt-2 border-t border-[#E5D8B0]/60">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#475569] block mb-1">
                    Special Requests
                  </span>
                  <p className="text-sm text-[#334155] italic">
                    &ldquo;{draft.guestInfo.specialRequests}&rdquo;
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Bank Transfer Method + Transfer Confirmation Button */}
        <div className="lg:col-span-6 space-y-6">
          <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E5D8B0] shadow-md space-y-5">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5D8B0]/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1E293B] text-[#E5C158] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
                    Bank Transfer Payment
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    Direct Naira (NGN) bank transfer
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1E293B] text-[#E5C158] whitespace-nowrap shrink-0">
                NGN Transfer
              </span>
            </div>

            {/* Bank Transfer Details Card */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-4">
              <div className="space-y-3 text-sm sm:text-base text-[#334155]">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <span className="text-xs sm:text-sm font-medium text-[#475569]">
                    Account Name
                  </span>
                  <strong className="text-base sm:text-lg font-bold text-[#1E293B]">
                    {ACCOUNT_NAME}
                  </strong>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <span className="text-xs sm:text-sm font-medium text-[#475569]">Bank Name</span>
                  <span className="text-base sm:text-lg font-semibold text-[#1E293B]">
                    {BANK_NAME}
                  </span>
                </div>

                {/* Copyable Account Number */}
                <div className="p-3.5 rounded-xl bg-white border border-[#E5D8B0] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[#475569]">
                      Account Number
                    </span>
                    <span className="font-mono text-lg sm:text-xl font-bold tracking-wider text-[#1E293B]">
                      {ACCOUNT_NUMBER}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('account', ACCOUNT_NUMBER)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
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

                {/* Copyable Amount */}
                <div className="p-3.5 rounded-xl bg-white border border-[#E5D8B0] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[#475569]">
                      Amount to Transfer
                    </span>
                    <span className="font-mono text-lg sm:text-xl font-bold text-gold-800">
                      {formatCurrency(draft.grandTotal)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('amount', String(Math.round(draft.grandTotal)))}
                    className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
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

              <div className="text-xs sm:text-sm text-[#475569] flex items-start gap-2 pt-2 border-t border-[#E5D8B0]/70">
                <Info className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
                <span>
                  Transfer the exact amount above, then tap the button below. Our front desk will immediately verify your payment and email your confirmation.
                </span>
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Primary Transfer Confirmation Button */}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleConfirmTransfer}
              className="w-full min-h-[54px] py-4 px-5 rounded-xl font-bold text-sm sm:text-base text-[#1E293B] bg-gradient-to-r from-[#E5C158] via-[#D4AF37] to-[#C59F2B] hover:brightness-105 disabled:opacity-60 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer text-center"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Submitting Transfer Notice...</span>
                </>
              ) : (
                <>
                  <span>
                    I have transferred {formatCurrency(draft.grandTotal)} to {ACCOUNT_NAME}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-4 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-gold-700" />
                Verified by 24/7 Front Desk
              </span>
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-gold-700" />
                Secure Reservation Hold
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
