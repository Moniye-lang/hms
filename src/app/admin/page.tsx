'use client';

import React, { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import { getHotelDateString, getTodayDateString } from '@/lib/dateUtils';
import { triggerHotelStatePull } from '@/components/layout/HotelStateSync';
import {
  BedDouble,
  Users,
  Package,
  Sliders,
  ArrowRight,
  ShieldCheck,
  DollarSign,
  Calendar,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { AdminAppBanner } from '@/components/admin/AdminAppControls';

const ADMIN_ESCALATION_MS = 24 * 60 * 60 * 1000;

function isPendingEscalated(createdAt?: string): boolean {
  if (!createdAt) return false;
  const ts = new Date(createdAt).getTime();
  return Number.isFinite(ts) && Date.now() - ts >= ADMIN_ESCALATION_MS;
}

function getStatusPill(status: string) {
  switch (status) {
    case 'checked_in':
      return { label: 'Checked In', cls: 'bg-sky-100 border-sky-200 text-sky-900' };
    case 'confirmed':
      return { label: 'Confirmed', cls: 'bg-emerald-100 border-emerald-200 text-emerald-800' };
    case 'checked_out':
      return { label: 'Checked Out', cls: 'bg-slate-100 border-slate-200 text-slate-700' };
    case 'cancelled':
      return { label: 'Cancelled', cls: 'bg-rose-100 border-rose-200 text-rose-800' };
    case 'pending':
      return { label: 'Escalated (24h+)', cls: 'bg-amber-100 border-amber-300 text-amber-900' };
    default:
      return { label: status.replace('_', ' '), cls: 'bg-[#FBF5DF] border-[#E5D8B0] text-[#1E293B]' };
  }
}

export default function AdminOverviewPage() {
  const rooms = useHotelStore((s) => s.rooms);
  const reservations = useHotelStore((s) => s.reservations);
  const activeStays = useHotelStore((s) => s.activeStays);
  const inventory = useHotelStore((s) => s.inventory);
  const maintenanceTasks = useHotelStore((s) => s.maintenanceTasks);
  const staffReports = useHotelStore((s) => s.staffReports);

  // Pull live MongoDB state immediately on mount
  useEffect(() => {
    triggerHotelStatePull();
  }, []);

  const today = getTodayDateString();

  // Cross-reference active in-house stays, never hide actively checked-in guests,
  // and keep pending bookings < 24h with reception until escalated
  const adminVisibleReservations = useMemo(() => {
    const activeStayResIds = new Set(
      activeStays
        .filter((st) => st.status === 'active' && st.reservationId)
        .map((st) => st.reservationId)
    );

    return reservations
      .map((r) =>
        activeStayResIds.has(r.id) &&
        r.status !== 'checked_in' &&
        r.status !== 'checked_out' &&
        r.status !== 'cancelled'
          ? { ...r, status: 'checked_in' as const }
          : r
      )
      .filter((r) => {
        if (r.status !== 'checked_in' && r.checkOutDate && r.checkOutDate < today) return false;
        return r.status !== 'pending' || isPendingEscalated(r.createdAt);
      })
      .sort((a, b) => {
        const ta = new Date(a.createdAt || 0).getTime() || 0;
        const tb = new Date(b.createdAt || 0).getTime() || 0;
        return tb - ta;
      });
  }, [reservations, activeStays, today]);

  const availableRooms = rooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
  const bookedRooms = rooms.filter((r) => r.occupancyStatus !== 'AVAILABLE').length;
  const checkedInCount = adminVisibleReservations.filter((r) => r.status === 'checked_in').length;
  const confirmedCount = adminVisibleReservations.filter((r) => r.status === 'confirmed').length;
  const activeReservations = adminVisibleReservations.filter(
    (r) => r.status === 'checked_in' || r.status === 'confirmed' || r.status === 'pending'
  );
  const lowStockCount = inventory.filter(
    (i) => i.currentStock <= (i.reorderPoint ?? 5)
  ).length;
  const openMaintenance = maintenanceTasks.filter((t) => t.status !== 'resolved').length;
  const pendingReports = staffReports.filter((r) => r.status === 'pending').length;

  // Live Revenue Summary across ALL confirmed, checked-in, and completed stays (never drops checked-out revenue)
  const revenueMetrics = useMemo(() => {
    const currentMonth = today.slice(0, 7); // YYYY-MM
    let totalCollected = 0;
    let totalBooked = 0;
    let todayCollected = 0;
    let todayBookingsCount = 0;
    let monthCollected = 0;
    let outstandingBalance = 0;

    for (const r of reservations) {
      if (r.status === 'cancelled' || r.status === 'pending') continue;
      const total = Math.max(0, Number(r.totalAmount) || 0);
      const paid = Math.max(0, Number(r.depositPaid) || 0);
      const effectivePaid = r.paymentStatus === 'paid' && paid === 0 ? total : paid;

      totalBooked += total;
      totalCollected += effectivePaid;

      if (r.status === 'confirmed' || r.status === 'checked_in') {
        outstandingBalance += Math.max(0, total - effectivePaid);
      }

      const bookingHotelDay = r.createdAt
        ? getHotelDateString(new Date(r.createdAt))
        : r.checkInDate;
      if (bookingHotelDay === today || r.checkInDate === today) {
        todayCollected += effectivePaid;
        todayBookingsCount += 1;
      }
      if (
        (bookingHotelDay && bookingHotelDay.startsWith(currentMonth)) ||
        (r.checkInDate && r.checkInDate.startsWith(currentMonth))
      ) {
        monthCollected += effectivePaid;
      }
    }

    return {
      totalCollected,
      totalBooked,
      todayCollected,
      todayBookingsCount,
      monthCollected,
      outstandingBalance,
    };
  }, [reservations, today]);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
          Executive Overview
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">
          Paramount Place Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light">
          Live summary of room availability, staff, stock alerts, and hotel maintenance.
        </p>
      </div>

      {/* Add to Home Screen & Push Notifications Quick Bar */}
      <AdminAppBanner />

      {/* 4 Clean KPI Cards (Mobile-First 2-col Grid) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-2">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#334155]">
            <span>Available Rooms</span>
            <BedDouble className="w-4 h-4 text-gold-700 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">
            {availableRooms} <span className="text-xs sm:text-sm font-normal text-[#334155]">/ {rooms.length}</span>
          </p>
          <p className="text-[11px] text-[#334155]">{bookedRooms} currently occupied / reserved</p>
        </div>

        <Link
          href="/admin/reservations"
          className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] hover:border-gold-500 transition-colors space-y-2 block"
        >
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#334155]">
            <span>Reservations</span>
            <Users className="w-4 h-4 text-gold-700 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">
            {activeReservations.length}
          </p>
          <p className="text-[11px] text-[#334155]">
            {checkedInCount} checked in &middot; {confirmedCount} confirmed
          </p>
          <p className="text-[11px] font-semibold text-gold-700 inline-flex items-center gap-1">
            <span>View all ({adminVisibleReservations.length})</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>

        <Link
          href="/admin/inventory"
          className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] hover:border-gold-500 transition-colors space-y-2 block"
        >
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#334155]">
            <span>Low Stock Alerts</span>
            <Package className="w-4 h-4 text-gold-700 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">{lowStockCount}</p>
          <p className="text-[11px] text-[#334155] inline-flex items-center gap-1">
            <span>View stock</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>

        <Link
          href="/admin/maintenance"
          className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] hover:border-gold-500 transition-colors space-y-2 block"
        >
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#334155]">
            <span>Open Work Items</span>
            <Sliders className="w-4 h-4 text-gold-700 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">{openMaintenance}</p>
          <p className="text-[11px] text-[#334155] inline-flex items-center gap-1">
            <span>Review reports</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>
      </div>

      {/* Live Room Revenue Overview */}
      <div className="rounded-2xl bg-[#1E293B] text-[#FDF8E7] border border-[#D4AF37]/45 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#E5C158]" />
            <h2 className="text-base sm:text-lg font-bold text-white">Room Revenue Overview</h2>
          </div>
          <span className="text-[11px] text-[#CBD5E1]">
            Confirmed, in-house &amp; checked-out stays
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3.5 sm:p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] font-semibold text-[#CBD5E1] flex items-center justify-between gap-1">
              <span>Today&rsquo;s Revenue</span>
              <Calendar className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono text-[#E5C158] break-words">
              {formatCurrency(revenueMetrics.todayCollected)}
            </p>
            <p className="text-[10px] text-[#94A3B8]">
              {revenueMetrics.todayBookingsCount}{' '}
              {revenueMetrics.todayBookingsCount === 1 ? 'stay' : 'stays'} today
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] font-semibold text-[#CBD5E1] flex items-center justify-between gap-1">
              <span>This Month</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono text-white break-words">
              {formatCurrency(revenueMetrics.monthCollected)}
            </p>
            <p className="text-[10px] text-[#94A3B8]">Collected in {today.slice(0, 7)}</p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] font-semibold text-[#CBD5E1] flex items-center justify-between gap-1">
              <span>Total Collected</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono text-emerald-300 break-words">
              {formatCurrency(revenueMetrics.totalCollected)}
            </p>
            <p className="text-[10px] text-[#94A3B8]">
              Of {formatCurrency(revenueMetrics.totalBooked)} booked
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] font-semibold text-[#CBD5E1] flex items-center justify-between gap-1">
              <span>Outstanding Balance</span>
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            </span>
            <p
              className={`text-lg sm:text-xl font-bold font-mono break-words ${
                revenueMetrics.outstandingBalance > 0 ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {formatCurrency(revenueMetrics.outstandingBalance)}
            </p>
            <p className="text-[10px] text-[#94A3B8]">
              {revenueMetrics.outstandingBalance > 0 ? 'Unpaid on active stays' : 'All active stays settled'}
            </p>
          </div>
        </div>
      </div>

      {/* Incoming Staff Reports Preview */}
      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-gold-700" />
            <h2 className="text-base sm:text-lg font-bold text-[#1E293B]">
              Incoming Staff Reports
            </h2>
            {pendingReports > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37] text-[#1E293B]">
                {pendingReports} pending
              </span>
            )}
          </div>
          <Link href="/admin/reports" className="text-xs font-semibold text-gold-700 hover:underline">
            View all reports &rarr;
          </Link>
        </div>

        {staffReports.length === 0 ? (
          <p className="text-xs text-[#475569]">
            No staff reports submitted yet. Reports from Room Management Staff and Stock Report Staff will appear here automatically.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {staffReports.slice(0, 4).map((rep) => (
              <Link
                key={rep.id}
                href="/admin/reports"
                className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] hover:border-[#8E7322] transition-colors space-y-1.5 block"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-gold-700">
                    {rep.department === 'room_management'
                      ? 'Room Management Staff'
                      : 'Stock Report Staff'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      rep.status === 'reviewed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {rep.status === 'reviewed' ? 'Reviewed' : 'Pending'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-[#1E293B] truncate">{rep.title}</p>
                <p className="text-[11px] text-[#475569] truncate">
                  {rep.reportedBy} · {formatDateTime(rep.createdAt)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Recent Bookings */}
      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#1E293B]">Recent Bookings</h2>
            <p className="text-[11px] text-[#475569]">
              Pending requests remain with reception and only escalate to Admin if unattended for 24+ hours.
            </p>
          </div>
          <Link href="/admin/reservations" className="text-xs font-semibold text-gold-700 hover:underline">
            View all reservations &rarr;
          </Link>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-3">
          {adminVisibleReservations.length === 0 ? (
            <p className="text-xs text-[#475569]">No confirmed or escalated bookings yet.</p>
          ) : (
          adminVisibleReservations.slice(0, 6).map((res) => {
            const pill = getStatusPill(res.status);
            return (
              <div
                key={res.id}
                className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-charcoal-800">{res.reference}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${pill.cls}`}
                  >
                    {pill.label}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#1E293B]">{res.guestName}</span>
                  <span className="font-bold text-[#1E293B]">{formatCurrency(res.totalAmount)}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#475569]">
                  <span>Unit {res.roomNumber}</span>
                  <span>
                    {res.checkInDate} &rarr; {res.checkOutDate}
                  </span>
                </div>
              </div>
            );
          })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5D8B0] text-[#334155]">
                <th className="py-2.5 pr-4 font-semibold">Ref</th>
                <th className="py-2.5 pr-4 font-semibold">Guest</th>
                <th className="py-2.5 pr-4 font-semibold">Unit</th>
                <th className="py-2.5 pr-4 font-semibold">Dates</th>
                <th className="py-2.5 pr-4 font-semibold">Total</th>
                <th className="py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5D8B0]/60">
              {adminVisibleReservations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#475569]">
                    No confirmed or 24h+ escalated bookings yet.
                  </td>
                </tr>
              ) : (
              adminVisibleReservations.slice(0, 6).map((res) => {
                const pill = getStatusPill(res.status);
                return (
                  <tr key={res.id}>
                    <td className="py-3 pr-4 font-mono font-semibold text-charcoal-800">{res.reference}</td>
                    <td className="py-3 pr-4 font-medium text-[#1E293B]">{res.guestName}</td>
                    <td className="py-3 pr-4 text-[#1E293B]">{res.roomNumber}</td>
                    <td className="py-3 pr-4 text-[#334155]">
                      {res.checkInDate} &rarr; {res.checkOutDate}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-[#1E293B]">
                      {formatCurrency(res.totalAmount)}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-semibold ${pill.cls}`}
                      >
                        {pill.label}
                      </span>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
