'use client';

import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  X,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { useHotelStore } from '@/store';
import type { StaffReportDepartment } from '@/store/types';
import { formatCurrency, formatDateTime } from '@/lib/formatters';

interface StaffReportPanelProps {
  department: StaffReportDepartment;
}

export const StaffReportPanel: React.FC<StaffReportPanelProps> = ({ department }) => {
  const rooms = useHotelStore((s) => s.rooms);
  const reservations = useHotelStore((s) => s.reservations);
  const activeStays = useHotelStore((s) => s.activeStays);
  const inventory = useHotelStore((s) => s.inventory);
  const inventoryMovements = useHotelStore((s) => s.inventoryMovements);
  const staffReports = useHotelStore((s) => s.staffReports);
  const submitStaffReport = useHotelStore((s) => s.submitStaffReport);
  const currentUser = useHotelStore((s) => s.currentUser);

  const [isOpen, setIsOpen] = useState(false);
  const [reportedBy, setReportedBy] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'normal' | 'attention' | 'urgent'>('normal');
  const [summary, setSummary] = useState('');
  const [sentNotice, setSentNotice] = useState(false);

  const isRoomDept = department === 'room_management';

  const liveMetrics = useMemo<Record<string, string | number>>(() => {
    if (isRoomDept) {
      const available = rooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;
      const occupied = rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
      const dirty = rooms.filter((r) => r.housekeepingStatus === 'DIRTY').length;
      const metrics: Record<string, string | number> = {
        'Available Rooms': available,
        'Occupied Rooms': occupied,
        'Needs Cleaning': dirty,
        'Active Stays': activeStays.length,
        Reservations: reservations.length,
      };
      return metrics;
    }

    const lowStock = inventory.filter((i) => i.currentStock <= i.reorderPoint).length;
    const totalVal = inventory.reduce((sum, i) => sum + i.currentStock * i.unitCost, 0);
    const metrics: Record<string, string | number> = {
      'Total SKUs': inventory.length,
      'Low Stock Alerts': lowStock,
      'Stock Value': formatCurrency(totalVal),
      'Logged Movements': inventoryMovements.length,
    };
    return metrics;
  }, [isRoomDept, rooms, activeStays.length, reservations.length, inventory, inventoryMovements.length]);

  const deptReports = useMemo(
    () => staffReports.filter((r) => r.department === department),
    [staffReports, department]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;

    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const reporter =
      reportedBy.trim() ||
      currentUser?.name ||
      (isRoomDept ? 'Room Management Staff' : 'Stock Report Staff');

    submitStaffReport({
      department,
      title: cleanTitle,
      summary: cleanSummary,
      reportedBy: reporter,
      priority,
      metrics: liveMetrics,
    });

    // Notify Admin devices via Web Push (even if Admin app is closed)
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      void fetch('/api/push/admin-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          body: cleanSummary,
          department,
          priority,
          reportedBy: reporter,
          url: '/admin/reports',
        }),
      }).catch(() => {
        // Non-blocking: report is already saved in state
      });
    }

    setTitle('');
    setSummary('');
    setPriority('normal');
    setIsOpen(false);
    setSentNotice(true);
    setTimeout(() => setSentNotice(false), 4500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 w-full">
      <div className="rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] p-4 sm:p-5 shadow-sm space-y-4">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1E293B] text-[#E5C158] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#1E293B]">
                {isRoomDept ? 'Report to Admin · Room Management' : 'Report to Admin · Stock & Inventory'}
              </h2>
              <p className="text-xs text-[#475569]">
                All submitted reports are delivered directly to the Admin Dashboard with live metrics attached.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
          >
            {isOpen ? (
              <>
                <X className="w-4 h-4" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 text-[#E5C158]" />
                <span>Send Report to Admin</span>
              </>
            )}
          </button>
        </div>

        {/* Success Toast */}
        {sentNotice && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Your report has been sent directly to Admin for review.</span>
          </div>
        )}

        {/* Collapsible Report Form */}
        {isOpen && (
          <form
            onSubmit={handleSubmit}
            className="pt-4 border-t border-[#E5D8B0] space-y-4"
          >
            {/* Auto-attached Live Snapshot */}
            <div className="rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] p-3.5 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-700">
                Auto-Attached Live Snapshot
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(liveMetrics).map(([label, val]) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] text-xs text-[#1E293B]"
                  >
                    <span className="text-[#475569]">{label}:</span>
                    <strong className="font-bold">{val}</strong>
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1E293B]">
                  Staff Name
                </label>
                <input
                  type="text"
                  value={reportedBy}
                  onChange={(e) => setReportedBy(e.target.value)}
                  placeholder={isRoomDept ? 'e.g. Tunde (Front Desk)' : 'e.g. Chidi (Storekeeper)'}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E5D8B0] bg-white text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1E293B]">
                  Report Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isRoomDept
                      ? 'e.g. Evening Shift Room Handover'
                      : 'e.g. Daily Stock & Low-Inventory Report'
                  }
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E5D8B0] bg-white text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1E293B]">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'normal' | 'attention' | 'urgent')}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E5D8B0] bg-white text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-400"
                >
                  <option value="normal">Normal Update</option>
                  <option value="attention">Needs Admin Attention</option>
                  <option value="urgent">Urgent Action Required</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1E293B]">
                Report Details / Notes *
              </label>
              <textarea
                required
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={
                  isRoomDept
                    ? 'Summarize check-ins, room readiness, guest requests, or maintenance handovers...'
                    : 'Summarize stock counts, items needing restock, wastage logged, or supplier notes...'
                }
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E5D8B0] bg-white text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-400"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <span>Submit to Admin</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Recent Submitted Reports Status Strip */}
        {deptReports.length > 0 && (
          <div className="pt-3 border-t border-[#E5D8B0] space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
              Recent Reports Sent to Admin ({deptReports.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {deptReports.slice(0, 3).map((rep) => (
                <div
                  key={rep.id}
                  className="p-3 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1E293B] truncate">{rep.title}</p>
                    <p className="text-[11px] text-[#475569] truncate">
                      {rep.reportedBy} · {formatDateTime(rep.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${rep.status === 'reviewed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                      }`}
                  >
                    {rep.status === 'reviewed' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Reviewed</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3" />
                        <span>Sent</span>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
