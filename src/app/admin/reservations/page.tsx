'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useHotelStore } from '@/store';
import type { Reservation } from '@/store/types';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/formatters';
import { computeAdminMetrics } from '@/lib/adminMetrics';
import { triggerHotelStatePull } from '@/components/layout/HotelStateSync';
import {
  Calendar,
  Search,
  BedDouble,
  Users,
  Phone,
  Mail,
  Clock,
  CheckCircle2,
  X,
  Eye,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Tag,
  RefreshCw,
} from 'lucide-react';

type StatusFilter =
  | 'all'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'cancelled'
  | 'escalated';

function getStatusBadge(status: Reservation['status']) {
  switch (status) {
    case 'confirmed':
      return {
        label: 'Confirmed',
        cls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    case 'checked_in':
      return {
        label: 'Checked In',
        cls: 'bg-sky-100 text-sky-900 border-sky-200',
      };
    case 'checked_out':
      return {
        label: 'Checked Out',
        cls: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        cls: 'bg-rose-100 text-rose-800 border-rose-200',
      };
    case 'pending':
      return {
        label: 'Escalated (24h+)',
        cls: 'bg-amber-100 text-amber-900 border-amber-300',
      };
    default:
      return {
        label: String(status),
        cls: 'bg-[#FBF5DF] text-[#1E293B] border-[#E5D8B0]',
      };
  }
}

export default function AdminReservationsPage() {
  const rooms = useHotelStore((s) => s.rooms);
  const reservations = useHotelStore((s) => s.reservations);
  const activeStays = useHotelStore((s) => s.activeStays);
  const acceptReservation = useHotelStore((s) => s.acceptReservation);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includePast, setIncludePast] = useState(false);
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Pull fresh live MongoDB state immediately on page visit
  useEffect(() => {
    triggerHotelStatePull();
  }, []);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/hotel-state', { cache: 'no-store' });
      if (res.ok) {
        const payload = await res.json();
        if (payload?.data && Array.isArray(payload.data.reservations)) {
          useHotelStore.setState({
            ...(Array.isArray(payload.data.rooms) ? { rooms: payload.data.rooms } : {}),
            reservations: payload.data.reservations,
            ...(Array.isArray(payload.data.activeStays) ? { activeStays: payload.data.activeStays } : {}),
          });
        }
      }
      triggerHotelStatePull();
    } catch {
      // ignore transient errors
    } finally {
      setRefreshing(false);
    }
  };

  // Single source of truth shared with /admin Overview so Available Rooms & Reservation counts match 100%
  const metrics = useMemo(
    () => computeAdminMetrics(rooms, reservations, activeStays, { includePast }),
    [rooms, reservations, activeStays, includePast]
  );

  const scopedReservations = metrics.scopedReservations;
  const counts = metrics.counts;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedReservations.filter((r) => {
      if (statusFilter === 'escalated') {
        if (r.status !== 'pending') return false;
      } else if (statusFilter !== 'all' && r.status !== statusFilter) {
        return false;
      }

      if (!q) return true;
      return (
        r.reference.toLowerCase().includes(q) ||
        r.guestName.toLowerCase().includes(q) ||
        (r.guestEmail || '').toLowerCase().includes(q) ||
        (r.guestPhone || '').toLowerCase().includes(q) ||
        (r.paymentTag || '').toLowerCase().includes(q) ||
        String(r.roomNumber || '').toLowerCase().includes(q) ||
        String(r.roomCategory || '').toLowerCase().includes(q)
      );
    });
  }, [scopedReservations, statusFilter, searchQuery]);

  const handleAcceptEscalated = async (resItem: Reservation) => {
    setBusyId(resItem.id);
    setFeedback(null);
    try {
      const resp = await fetch(`/api/bookings/${encodeURIComponent(resItem.id)}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'accept' }),
      });
      if (!resp.ok && resp.status !== 404) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || 'Could not confirm booking.');
      }
      acceptReservation(resItem.id);
      if (selectedRes?.id === resItem.id) {
        setSelectedRes({ ...resItem, status: 'confirmed', paymentStatus: 'paid' });
      }
      setFeedback({
        type: 'success',
        text: `Escalated booking ${resItem.reference} confirmed — email sent to ${resItem.guestEmail}.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not confirm reservation.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
            Executive Oversight
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">Reservations</h1>
          <p className="text-xs sm:text-sm text-[#334155] font-light">
            Live view of confirmed, checked-in, and 24h+ escalated reservations across all 17 rooms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includePast}
              onChange={(e) => setIncludePast(e.target.checked)}
              className="rounded border-[#E5D8B0] accent-[#1E293B]"
            />
            <span>Include past check-outs</span>
          </label>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded hover:bg-black/5 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 24h+ Escalated Alert Strip (shown only when overdue pending requests exist) */}
      {counts.escalated > 0 && (
        <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-2 font-semibold text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            {counts.escalated} unattended{' '}
            {counts.escalated === 1 ? 'reservation has' : 'reservations have'} been pending for
            24+ hours and escalated to Admin.
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter('escalated')}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
          >
            Review Escalated
          </button>
        </div>
      )}

      {/* Live Room Availability Sync Strip (matches /admin Overview 100%) */}
      <div className="rounded-2xl bg-[#1E293B] text-[#FDF8E7] border border-[#D4AF37]/45 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="inline-flex items-center gap-2">
            <BedDouble className="w-4 h-4 text-[#E5C158] shrink-0" />
            <span className="text-[#CBD5E1]">Available Rooms:</span>
            <strong className="text-sm sm:text-base font-bold text-emerald-300">
              {metrics.availableRooms} / {metrics.totalRooms}
            </strong>
          </div>
          <span className="text-[#CBD5E1]">
            Occupied:{' '}
            <strong className="text-white">{metrics.occupiedRooms}</strong>{' '}
            <span className="text-[#94A3B8]">
              ({metrics.occupiedWithCheckInRooms.length} with check-in
              {metrics.manualOccupiedRooms.length > 0
                ? ` + ${metrics.manualOccupiedRooms.length} manual floor`
                : ''}
              )
            </span>
          </span>
          <span className="text-[#CBD5E1]">
            Reserved: <strong className="text-amber-300">{metrics.reservedRooms}</strong>
          </span>
          {metrics.outOfServiceRooms > 0 && (
            <span className="text-[#CBD5E1]">
              Out of Service:{' '}
              <strong className="text-rose-300">{metrics.outOfServiceRooms}</strong>
            </span>
          )}
        </div>

        {metrics.manualOccupiedRooms.length > 0 && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-medium">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-300" />
            <span>
              Marked Occupied on Room Grid without reservation: Room{' '}
              <strong>{metrics.manualOccupiedRooms.map((r) => r.roomNumber).join(', ')}</strong>
            </span>
          </div>
        )}
      </div>

      {/* KPI Summary Strip (Operational Counts — No Booking Value) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-left p-4 rounded-2xl bg-[#FBF5DF] border transition-colors space-y-1 cursor-pointer ${
            statusFilter === 'all'
              ? 'border-[#1E293B] ring-1 ring-[#1E293B]/20'
              : 'border-[#E5D8B0] hover:border-[#D4AF37]'
          }`}
        >
          <span className="text-[11px] font-semibold text-[#475569] block">
            {includePast ? 'All Reservations' : 'Total Reservations'}
          </span>
          <p className="text-2xl font-bold text-[#1E293B]">{counts.all}</p>
          <span className="text-[10px] text-[#475569] block">
            {counts.active} active &middot; {counts.checkedOut} checked out
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('checked_in')}
          className={`text-left p-4 rounded-2xl bg-[#FBF5DF] border transition-colors space-y-1 cursor-pointer ${
            statusFilter === 'checked_in'
              ? 'border-sky-600 ring-1 ring-sky-600/20'
              : 'border-[#E5D8B0] hover:border-[#D4AF37]'
          }`}
        >
          <span className="text-[11px] font-semibold text-[#475569] block">
            Checked In (In-House)
          </span>
          <p className={`text-2xl font-bold ${counts.checkedIn > 0 ? 'text-sky-800' : 'text-[#1E293B]'}`}>
            {counts.checkedIn}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('confirmed')}
          className={`text-left p-4 rounded-2xl bg-[#FBF5DF] border transition-colors space-y-1 cursor-pointer ${
            statusFilter === 'confirmed'
              ? 'border-emerald-600 ring-1 ring-emerald-600/20'
              : 'border-[#E5D8B0] hover:border-[#D4AF37]'
          }`}
        >
          <span className="text-[11px] font-semibold text-[#475569] block">
            Confirmed (Upcoming)
          </span>
          <p className={`text-2xl font-bold ${counts.confirmed > 0 ? 'text-emerald-800' : 'text-[#1E293B]'}`}>
            {counts.confirmed}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('checked_out')}
          className={`text-left p-4 rounded-2xl bg-[#FBF5DF] border transition-colors space-y-1 cursor-pointer ${
            statusFilter === 'checked_out'
              ? 'border-[#1E293B] ring-1 ring-[#1E293B]/20'
              : 'border-[#E5D8B0] hover:border-[#D4AF37]'
          }`}
        >
          <span className="text-[11px] font-semibold text-[#475569] block">
            Checked Out
          </span>
          <p className="text-2xl font-bold text-[#1E293B]">{counts.checkedOut}</p>
        </button>
      </div>

      {/* Search & Status Filter Toolbar */}
      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 space-y-3.5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-gold-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by reference (HX-...), guest, phone, email, or room..."
            className="w-full min-h-[42px] pl-10 pr-8 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] focus:border-[#D4AF37] text-xs sm:text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#1E293B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
              { id: 'checked_in', label: `Checked In (${counts.checkedIn})` },
              { id: 'checked_out', label: `Checked Out (${counts.checkedOut})` },
              { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
              ...(counts.escalated > 0
                ? [{ id: 'escalated', label: `Escalated 24h+ (${counts.escalated})` }]
                : []),
            ] as Array<{ id: StatusFilter; label: string }>
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E293B] text-[#E5C158] border-[#1E293B]'
                    : 'bg-[#FDF8E7] text-[#334155] border-[#E5D8B0] hover:border-[#D4AF37]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Reservations List */}
      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6">
        {filtered.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Calendar className="w-8 h-8 text-gold-700/70 mx-auto" />
            <p className="text-sm font-semibold text-[#1E293B]">
              No matching reservations found
            </p>
            <p className="text-xs text-[#475569] max-w-md mx-auto">
              {includePast
                ? 'Try clearing your search or status filter.'
                : 'Bookings whose check-out date has passed are hidden automatically. Check "Include past check-outs" above to inspect older records.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {filtered.map((res) => {
                const badge = getStatusBadge(res.status);
                return (
                  <div
                    key={res.id}
                    className="p-4 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#1E293B] px-2 py-0.5 rounded bg-white border border-[#E5D8B0]">
                        {res.reference}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-bold text-[#1E293B]">{res.guestName}</p>
                      <p className="text-[11px] text-[#475569]">
                        Room {res.roomNumber} · {res.roomCategory} · {res.numberOfGuests}{' '}
                        {res.numberOfGuests === 1 ? 'Guest' : 'Guests'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#334155] pt-1 border-t border-[#E5D8B0]/60">
                      <span>
                        {res.checkInDate} &rarr; {res.checkOutDate}
                      </span>
                      <div className="text-right">
                        <span className="font-mono font-bold text-[#1E293B] block">
                          {formatCurrency(res.totalAmount)}
                        </span>
                        <span className="text-[10px] font-semibold text-emerald-700 block">
                          Paid: {formatCurrency(res.depositPaid)}
                        </span>
                      </div>
                    </div>

                    {res.paymentTag && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gold-50 border border-gold-300 text-[10px] font-semibold text-[#1E293B]">
                        <Tag className="w-2.5 h-2.5 text-gold-700" />
                        <span>{res.paymentTag}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedRes(res)}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#FBF5DF] border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-gold-700" />
                        <span>Details</span>
                      </button>
                      {res.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === res.id}
                          onClick={() => void handleAcceptEscalated(res)}
                          className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {busyId === res.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Accept</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5D8B0] text-[#334155]">
                    <th className="py-2.5 pr-4 font-semibold">Ref</th>
                    <th className="py-2.5 pr-4 font-semibold">Guest</th>
                    <th className="py-2.5 pr-4 font-semibold">Room</th>
                    <th className="py-2.5 pr-4 font-semibold">Stay Dates</th>
                    <th className="py-2.5 pr-4 font-semibold">Total</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D8B0]/60">
                  {filtered.map((res) => {
                    const badge = getStatusBadge(res.status);
                    return (
                      <tr key={res.id} className="hover:bg-[#FDF8E7]/70 transition-colors">
                        <td className="py-3 pr-4 font-mono font-bold text-[#1E293B]">
                          {res.reference}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#1E293B]">{res.guestName}</p>
                          <p className="text-[11px] text-[#475569]">{res.guestPhone}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#1E293B]">Room {res.roomNumber}</p>
                          <p className="text-[11px] text-[#475569]">{res.roomCategory}</p>
                        </td>
                        <td className="py-3 pr-4 text-[#334155]">
                          <p className="font-medium text-[#1E293B]">
                            {res.checkInDate} &rarr; {res.checkOutDate}
                          </p>
                          <p className="text-[11px] text-[#475569]">
                            {res.numberOfGuests}{' '}
                            {res.numberOfGuests === 1 ? 'Guest' : 'Guests'}
                          </p>
                        </td>
                        <td className="py-3 pr-4 font-mono font-bold text-[#1E293B]">
                          <div>{formatCurrency(res.totalAmount)}</div>
                          <div className="text-[10px] font-sans font-semibold text-emerald-700">
                            Paid: {formatCurrency(res.depositPaid)}
                          </div>
                          {res.paymentTag && (
                            <span className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gold-50 border border-gold-300 text-[10px] font-sans font-semibold text-[#1E293B]">
                              <Tag className="w-2.5 h-2.5 text-gold-700" />
                              {res.paymentTag}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-semibold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {res.status === 'pending' && (
                              <button
                                type="button"
                                disabled={busyId === res.id}
                                onClick={() => void handleAcceptEscalated(res)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                {busyId === res.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3" />
                                )}
                                <span>Accept</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedRes(res)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FDF8E7] hover:bg-white border border-[#E5D8B0] text-[11px] font-semibold text-[#1E293B] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3 text-gold-700" />
                              <span>View</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Reservation Details Modal */}
      {selectedRes && (
        <div
          onClick={() => setSelectedRes(null)}
          className="fixed inset-0 z-50 bg-[#1E293B]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#E5D8B0] shadow-2xl max-w-lg w-full overflow-hidden"
          >
            <div className="bg-[#1E293B] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-semibold">
                  Reservation Details
                </p>
                <h2 className="text-base sm:text-lg font-bold text-white">
                  {selectedRes.reference} · {selectedRes.guestName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRes(null)}
                aria-label="Close details"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-[#1E293B]">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]">
                  <span className="text-[10px] uppercase font-semibold text-[#475569] block">
                    Room
                  </span>
                  <span className="font-bold flex items-center gap-1.5 mt-0.5">
                    <BedDouble className="w-3.5 h-3.5 text-gold-700" />
                    Room {selectedRes.roomNumber} ({selectedRes.roomCategory})
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]">
                  <span className="text-[10px] uppercase font-semibold text-[#475569] block">
                    Total Amount
                  </span>
                  <span className="font-mono font-bold text-[#1E293B] mt-0.5 block">
                    {formatCurrency(selectedRes.totalAmount)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]">
                  <span className="text-[10px] uppercase font-semibold text-[#475569] block">
                    Check-In (12:00 PM)
                  </span>
                  <span className="font-semibold mt-0.5 block">
                    {formatDate(selectedRes.checkInDate)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]">
                  <span className="text-[10px] uppercase font-semibold text-[#475569] block">
                    Check-Out (12:00 PM)
                  </span>
                  <span className="font-semibold mt-0.5 block">
                    {formatDate(selectedRes.checkOutDate)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                  <span>{selectedRes.guestEmail || 'No email provided'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                  <span>{selectedRes.guestPhone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                  <span>
                    Paid <strong className="text-emerald-700">{formatCurrency(selectedRes.depositPaid)}</strong> / {formatCurrency(selectedRes.totalAmount)}
                    {selectedRes.paymentMethod ? ` (${selectedRes.paymentMethod.replace('_', ' ')})` : ''}
                    {selectedRes.paymentTag ? ` · Tag: ${selectedRes.paymentTag}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                  <span>
                    {selectedRes.numberOfGuests}{' '}
                    {selectedRes.numberOfGuests === 1 ? 'Guest' : 'Guests'} · Status:{' '}
                    <strong className="capitalize">{selectedRes.status.replace('_', ' ')}</strong>
                  </span>
                </div>
                {selectedRes.createdAt && (
                  <div className="flex items-center gap-2 text-[#475569]">
                    <Clock className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                    <span>Booked: {formatDateTime(selectedRes.createdAt)}</span>
                  </div>
                )}
                {selectedRes.accessCode && (
                  <div className="flex items-center gap-2 text-[#475569]">
                    <ShieldCheck className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                    <span>
                      Passkey / Ref:{' '}
                      <strong className="font-mono text-[#1E293B]">
                        {selectedRes.accessCode}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {selectedRes.specialRequests && (
                <div className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-xs">
                  <span className="text-[10px] uppercase font-semibold text-[#475569] block mb-1">
                    Special Requests
                  </span>
                  <p className="text-[#1E293B] italic">&ldquo;{selectedRes.specialRequests}&rdquo;</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5D8B0]">
                {selectedRes.status === 'pending' && (
                  <button
                    type="button"
                    disabled={busyId === selectedRes.id}
                    onClick={() => void handleAcceptEscalated(selectedRes)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyId === selectedRes.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>Accept Escalated Booking</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedRes(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
