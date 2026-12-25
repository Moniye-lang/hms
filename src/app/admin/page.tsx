'use client';

import React from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import { BedDouble, Users, Package, Sliders, ArrowRight, ShieldCheck } from 'lucide-react';

export default function AdminOverviewPage() {
  const rooms = useHotelStore((s) => s.rooms);
  const reservations = useHotelStore((s) => s.reservations);
  const inventory = useHotelStore((s) => s.inventory);
  const maintenanceTasks = useHotelStore((s) => s.maintenanceTasks);
  const staffReports = useHotelStore((s) => s.staffReports);

  const availableRooms = rooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
  const bookedRooms = rooms.filter((r) => r.occupancyStatus !== 'AVAILABLE').length;
  const activeReservations = reservations.filter(
    (r) => r.status === 'pending' || r.status === 'confirmed' || r.status === 'checked_in'
  );
  const lowStockCount = inventory.filter(
    (i) => i.currentStock <= (i.reorderPoint ?? 5)
  ).length;
  const openMaintenance = maintenanceTasks.filter((t) => t.status !== 'resolved').length;
  const pendingReports = staffReports.filter((r) => r.status === 'pending').length;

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

        <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-2">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#334155]">
            <span>Reservations</span>
            <Users className="w-4 h-4 text-gold-700 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">{activeReservations.length}</p>
          <p className="text-[11px] text-[#334155]">Active &amp; upcoming</p>
        </div>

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

      {/* Staff Portals Quick Access */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
        <Link
          href="/room-staff"
          className="p-4 sm:p-5 rounded-2xl bg-[#1E293B] text-[#FDF8E7] border border-[#1E293B] hover:border-[#E5C158] transition-colors flex items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C158] block">
              Staff Route · /room-staff
            </span>
            <h2 className="text-base sm:text-lg font-bold text-white">Room Management Staff</h2>
            <p className="text-xs text-[#FDF8E7]/75">
              Room occupancy, check-ins, check-outs &amp; reservations
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-[#E5C158] shrink-0" />
        </Link>

        <Link
          href="/stock-staff"
          className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] text-[#1E293B] border border-[#E5D8B0] hover:border-[#8E7322] transition-colors flex items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-700 block">
              Staff Route · /stock-staff
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#1E293B]">Stock Report Staff</h2>
            <p className="text-xs text-[#475569]">
              Stock levels, restock logs, wastage &amp; audit trail
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-gold-700 shrink-0" />
        </Link>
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
          <h2 className="text-base sm:text-lg font-bold text-[#1E293B]">Recent Bookings</h2>
          <Link href="/room-staff" className="text-xs font-semibold text-gold-700 hover:underline">
            Manage in Room Staff &rarr;
          </Link>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-3">
          {reservations.slice(0, 6).map((res) => (
            <div
              key={res.id}
              className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-charcoal-800">{res.reference}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#FBF5DF] border border-[#E5D8B0] text-[10px] font-semibold capitalize text-[#1E293B]">
                  {res.status.replace('_', ' ')}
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
          ))}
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
              {reservations.slice(0, 6).map((res) => (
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
                  <td className="py-3 capitalize text-[#1E293B]">{res.status.replace('_', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
