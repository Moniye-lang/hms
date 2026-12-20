'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency } from '@/lib/formatters';
import { Search, Calendar, ShieldCheck, AlertCircle, CheckCircle2, KeyRound, X } from 'lucide-react';

function ManageBookingContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [bookingData, setBookingData] = useState<any>(null);

  // Lookup form state
  const [refInput, setRefInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [lookupMessage, setLookupMessage] = useState('');

  // Modify / Cancel confirmation state
  const [newCheckIn, setNewCheckIn] = useState('');
  const [newCheckOut, setNewCheckOut] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError('');
    fetch(`/api/bookings/manage?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load booking');
        setBookingData(data);
        setNewCheckIn(data.booking.checkIn);
        setNewCheckOut(data.booking.checkOut);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLookupMessage('');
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
    setBookingData((prev: any) => ({ ...prev, booking: data.booking, digitalKey: null }));
    setConfirmCancel(false);
    setActionMessage(`Booking cancelled. Refund: ${formatCurrency(data.refundAmount)}`);
  };

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto w-full space-y-8">
      <div className="text-center space-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
          Guest Self-Service
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#1E293B]">
          {token ? 'Manage Your Booking' : 'Find My Booking'}
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light">
          {token
            ? 'View your reservation details, digital key, or update your stay.'
            : 'Enter your booking reference and email to receive a secure manage link.'}
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Token View */}
      {token && loading && (
        <div className="p-8 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] text-center text-xs text-[#334155]">
          Loading your reservation...
        </div>
      )}

      {token && bookingData && (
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
                {bookingData.booking.status.replace('_', ' ')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[#475569] block">Guest</span>
                <strong className="text-[#1E293B]">{bookingData.booking.guestName}</strong>
              </div>
              <div>
                <span className="text-[#475569] block">Total Paid</span>
                <strong className="text-[#1E293B]">{formatCurrency(bookingData.booking.totalPrice)}</strong>
              </div>
              <div>
                <span className="text-[#475569] block">Check-In</span>
                <strong className="text-[#1E293B]">{bookingData.booking.checkIn}</strong>
              </div>
              <div>
                <span className="text-[#475569] block">Check-Out</span>
                <strong className="text-[#1E293B]">{bookingData.booking.checkOut}</strong>
              </div>
            </div>

            {bookingData.digitalKey && (
              <div className="p-4 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-center gap-3">
                <KeyRound className="w-8 h-8 text-[#1E293B] shrink-0" />
                <div className="text-xs">
                  <strong className="block text-[#1E293B]">Digital Room Key Active</strong>
                  <span className="font-mono text-[11px] text-[#334155]">
                    {bookingData.digitalKey.token}
                  </span>
                </div>
              </div>
            )}
          </div>

          {bookingData.booking.status !== 'cancelled' && (
            <div className="p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-5">
              <form onSubmit={handleModify} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-gold-700" /> New Check-In
                  </label>
                  <input
                    type="date"
                    value={newCheckIn}
                    onChange={(e) => setNewCheckIn(e.target.value)}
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
                    onChange={(e) => setNewCheckOut(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Update Dates
                </button>
              </form>

              <div className="pt-4 border-t border-[#E5D8B0] flex items-center justify-between gap-3">
                {!confirmCancel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline"
                  >
                    <X className="w-4 h-4" /> Cancel Reservation
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-rose-800 font-medium">Confirm cancellation?</span>
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold"
                    >
                      Yes, Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#E5D8B0] text-xs"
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

      {/* Lookup Form (Fallback when no token) */}
      {!token && (
        <form
          onSubmit={handleLookup}
          className="p-6 sm:p-8 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-4"
        >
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
              placeholder="you@example.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] py-3 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>Send Manage Link</span>
          </button>

          {lookupMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{lookupMessage}</span>
            </div>
          )}

          <div className="pt-2 text-center">
            <Link href="/booking" className="text-xs text-gold-700 font-semibold hover:underline">
              Need to make a new booking? &rarr;
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ManageBookingPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#334155]">Loading...</div>}>
      <ManageBookingContent />
    </Suspense>
  );
}
