'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatCurrency } from '@/lib/formatters';
import { getNextDayDateString, getTodayDateString } from '@/lib/dateUtils';
import { useHotelStore } from '@/store';
import {
  Search,
  Calendar,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  X,
} from 'lucide-react';

export default function ManageBookingPage() {
  const reservations = useHotelStore((s) => s.reservations);
  const activeStays = useHotelStore((s) => s.activeStays);

  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [bookingData, setBookingData] = useState<any>(null);

  // Lookup mode: passkey OR reference + email
  const [lookupMode, setLookupMode] = useState<'passkey' | 'reference'>('passkey');
  const [passkeyInput, setPasskeyInput] = useState('');
  const [refInput, setRefInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [lookupMessage, setLookupMessage] = useState('');

  // Modify / Cancel confirmation state
  const [newCheckIn, setNewCheckIn] = useState('');
  const [newCheckOut, setNewCheckOut] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  // Read ?token= on client without Suspense blocking initial render
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    if (!urlToken) return;

    setToken(urlToken);
    setLoading(true);
    setError('');

    fetch(`/api/bookings/manage?token=${encodeURIComponent(urlToken)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load booking');
        setBookingData(data);
        setNewCheckIn(data.booking.checkIn);
        setNewCheckOut(data.booking.checkOut);
      })
      .catch((err) => {
        setError(err.message);
        setToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const handlePasskeyLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLookupMessage('');
    const code = passkeyInput.trim().toUpperCase();
    if (!code) return;

    const matchedStay = activeStays.find(
      (s) => s.accessCode?.toUpperCase() === code
    );
    if (matchedStay) {
      const linkedRes = reservations.find((r) => r.id === matchedStay.reservationId);
      setBookingData({
        booking: {
          id: matchedStay.id,
          reference: linkedRes?.reference || matchedStay.reservationId || matchedStay.accessCode,
          guestName: matchedStay.guestName,
          checkIn: linkedRes?.checkInDate || matchedStay.checkInTime?.slice(0, 10) || 'Active Stay',
          checkOut: linkedRes?.checkOutDate || matchedStay.checkOutTime?.slice(0, 10) || '—',
          totalPrice: linkedRes?.totalAmount ?? 0,
          status: matchedStay.status,
        },
        roomType: { name: `Room ${matchedStay.roomNumber}` },
        digitalKey: { token: matchedStay.accessCode },
        isLocalRecord: true,
      });
      return;
    }

    const matchedRes = reservations.find(
      (r) =>
        r.reference?.toUpperCase() === code ||
        (r as any).accessCode?.toUpperCase() === code
    );
    if (matchedRes) {
      setBookingData({
        booking: {
          id: matchedRes.id,
          reference: matchedRes.reference,
          guestName: matchedRes.guestName,
          checkIn: matchedRes.checkInDate,
          checkOut: matchedRes.checkOutDate,
          totalPrice: matchedRes.totalAmount,
          status: matchedRes.status,
        },
        roomType: { name: `Room ${matchedRes.roomNumber}` },
        digitalKey: (matchedRes as any).accessCode
          ? { token: (matchedRes as any).accessCode }
          : null,
        isLocalRecord: true,
      });
      return;
    }

    setError(
      'No reservation matched that 6-character Stay Passkey. Try looking up with your Booking Reference and Email instead.'
    );
  };

  const handleReferenceLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLookupMessage('');

    const normalizedRef = refInput.trim().toUpperCase();
    const normalizedEmail = emailInput.trim().toLowerCase();

    // Check local synced reservations first for instant display
    const localMatch = reservations.find(
      (r) =>
        r.reference.toUpperCase() === normalizedRef &&
        r.guestEmail.toLowerCase() === normalizedEmail
    );
    if (localMatch) {
      setBookingData({
        booking: {
          id: localMatch.id,
          reference: localMatch.reference,
          guestName: localMatch.guestName,
          checkIn: localMatch.checkInDate,
          checkOut: localMatch.checkOutDate,
          totalPrice: localMatch.totalAmount,
          status: localMatch.status,
        },
        roomType: { name: `Room ${localMatch.roomNumber}` },
        digitalKey: null,
        isLocalRecord: true,
      });
      return;
    }

    try {
      const res = await fetch('/api/bookings/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: refInput, email: emailInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Lookup failed');
        return;
      }
      setLookupMessage(data.message);
    } catch {
      setError('Unable to reach the booking server right now. Please try again.');
    }
  };

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingData?.booking || !token) return;
    setError('');
    setActionMessage('');
    const res = await fetch(`/api/bookings/${bookingData.booking.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, checkIn: newCheckIn, checkOut: newCheckOut }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not update dates');
      return;
    }
    setBookingData((prev: any) => ({ ...prev, booking: data.booking }));
    setActionMessage('Reservation dates updated.');
  };

  const handleCancel = async () => {
    if (!bookingData?.booking || !token) return;
    setError('');
    const res = await fetch(`/api/bookings/${bookingData.booking.id}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not cancel booking');
      return;
    }
    const refundPhone =
      process.env.NEXT_PUBLIC_REFUND_PHONE?.trim() || '+234 809 000 1400';
    setBookingData((prev: any) => ({ ...prev, booking: data.booking, digitalKey: null }));
    setConfirmCancel(false);
    setActionMessage(`Booking cancelled. Please reach out to ${refundPhone} for refund.`);
  };

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto w-full space-y-8">
      <div className="text-center space-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
          Guest Self-Service
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#1E293B]">
          {bookingData ? 'Your Reservation' : 'Find Booking'}
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light">
          {bookingData
            ? 'View your reservation details, digital passkey, or update your stay.'
            : 'Enter your 6-character Stay Passkey or Booking Reference and Email to retrieve your reservation.'}
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Token Loading State (only when ?token= is actively fetching) */}
      {loading && (
        <div className="p-8 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] text-center text-xs sm:text-sm text-[#334155]">
          Loading your reservation...
        </div>
      )}

      {/* Active Booking View */}
      {!loading && bookingData && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-4 border-b border-[#E5D8B0]">
              <div>
                <span className="text-[11px] font-mono font-bold text-gold-700 uppercase">
                  {bookingData.booking.reference}
                </span>
                <h2 className="text-xl font-bold text-[#1E293B]">
                  {bookingData.roomType?.name || 'Paramount Stay'}
                </h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#1E293B] text-[#FDF8E7] text-xs font-semibold capitalize">
                {String(bookingData.booking.status || 'confirmed').replace('_', ' ')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs sm:text-sm">
              <div>
                <span className="text-[#475569] block text-xs">Guest</span>
                <strong className="text-[#1E293B]">{bookingData.booking.guestName}</strong>
              </div>
              <div>
                <span className="text-[#475569] block text-xs">Total</span>
                <strong className="text-[#1E293B]">{formatCurrency(bookingData.booking.totalPrice)}</strong>
              </div>
              <div>
                <span className="text-[#475569] block text-xs">Check-In</span>
                <strong className="text-[#1E293B]">{bookingData.booking.checkIn}</strong>
              </div>
              <div>
                <span className="text-[#475569] block text-xs">Check-Out</span>
                <strong className="text-[#1E293B]">{bookingData.booking.checkOut}</strong>
              </div>
            </div>

            {bookingData.digitalKey && (
              <div className="p-4 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-center gap-3">
                <KeyRound className="w-7 h-7 text-[#1E293B] shrink-0" />
                <div className="text-xs">
                  <strong className="block text-[#1E293B]">Stay Passkey Active</strong>
                  <span className="font-mono text-xs text-[#334155]">
                    {bookingData.digitalKey.token}
                  </span>
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setBookingData(null);
                  setToken(null);
                  setError('');
                  setActionMessage('');
                }}
                className="text-xs font-semibold text-gold-700 hover:underline cursor-pointer"
              >
                &larr; Look up another booking
              </button>
            </div>
          </div>

          {token && bookingData.booking.status !== 'cancelled' && (
            <div className="p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-5">
              <form onSubmit={handleModify} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-gold-700" /> New Check-In
                  </label>
                  <input
                    type="date"
                    value={newCheckIn}
                    min={getTodayDateString()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewCheckIn(val);
                      const nextDay = getNextDayDateString(val);
                      if (nextDay) setNewCheckOut(nextDay);
                    }}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-gold-700" /> New Check-Out
                  </label>
                  <input
                    type="date"
                    value={newCheckOut}
                    min={getNextDayDateString(newCheckIn) || newCheckIn}
                    onChange={(e) => setNewCheckOut(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Update Dates
                </button>
              </form>

              <div className="pt-4 border-t border-[#E5D8B0] flex items-center justify-between gap-3">
                {!confirmCancel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                  >
                    <X className="w-4 h-4" /> Cancel Reservation
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-rose-800 font-medium">Confirm cancellation?</span>
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Yes, Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#E5D8B0] text-xs cursor-pointer"
                    >
                      Keep
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Immediate Lookup Form (Never Stuck on Loading) */}
      {!loading && !bookingData && (
        <div className="p-6 sm:p-8 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]">
            <button
              type="button"
              onClick={() => {
                setLookupMode('passkey');
                setError('');
                setLookupMessage('');
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                lookupMode === 'passkey'
                  ? 'bg-[#1E293B] text-[#FDF8E7]'
                  : 'text-[#1E293B] hover:bg-[#FBF5DF]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>6-Char Passkey</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLookupMode('reference');
                setError('');
                setLookupMessage('');
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                lookupMode === 'reference'
                  ? 'bg-[#1E293B] text-[#FDF8E7]'
                  : 'text-[#1E293B] hover:bg-[#FBF5DF]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Reference &amp; Email</span>
            </button>
          </div>

          {lookupMode === 'passkey' ? (
            <form onSubmit={handlePasskeyLookup} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
                  6-Character Stay Passkey *
                </label>
                <input
                  type="text"
                  required
                  maxLength={12}
                  placeholder="e.g. A7K4P9"
                  value={passkeyInput}
                  onChange={(e) => setPasskeyInput(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm font-mono tracking-widest uppercase text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] py-3 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#E5C158]" />
                <span>Find My Stay</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleReferenceLookup} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
                  Booking Reference *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HX-48213"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
                  Email Used at Booking *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. tunde@gmail.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] py-3 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 text-[#E5C158]" />
                <span>Retrieve Booking</span>
              </button>
            </form>
          )}

          {lookupMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{lookupMessage}</span>
            </div>
          )}

          <div className="pt-2 text-center">
            <Link href="/booking" className="text-xs text-gold-700 font-semibold hover:underline">
              Need to make a new booking? &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
