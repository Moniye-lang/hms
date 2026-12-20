'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  BedDouble,
  Package,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { useHotelStore } from '@/store';
import type { StaffReportDepartment } from '@/store/types';
import { formatDateTime } from '@/lib/formatters';

type DeptFilter = 'all' | StaffReportDepartment;

export default function AdminStaffReportsPage() {
  const staffReports = useHotelStore((s) => s.staffReports);
  const markStaffReportReviewed = useHotelStore((s) => s.markStaffReportReviewed);

  const [deptFilter, setDeptFilter] = useState<DeptFilter>('all');
  const [pendingOnly, setPendingOnly] = useState(false);

  const pendingCount = useMemo(
    () => staffReports.filter((r) => r.status === 'pending').length,
    [staffReports]
  );

  const roomReportsCount = useMemo(
    () => staffReports.filter((r) => r.department === 'room_management').length,
    [staffReports]
  );

  const stockReportsCount = useMemo(
    () => staffReports.filter((r) => r.department === 'stock_report').length,
    [staffReports]
  );

  const filteredReports = useMemo(() => {
    return staffReports.filter((r) => {
      if (deptFilter !== 'all' && r.department !== deptFilter) return false;
      if (pendingOnly && r.status !== 'pending') return false;
      return true;
    });
  }, [staffReports, deptFilter, pendingOnly]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
          Staff-to-Admin Inbox
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">
          Staff Reports
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light">
          All shift updates, room handovers, and stock reports submitted by Room Management Staff and Stock Report Staff.
        </p>
      </div>

      {/* Summary KPI Row (Mobile-first 3-col) */}
      <div className="grid grid-cols-3 gap-3 sm:gap-5">
        <div className="p-3.5 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1">
          <span className="text-[10px] sm:text-xs font-semibold text-[#475569] block">
            Pending Review
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">{pendingCount}</p>
        </div>
        <div className="p-3.5 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1">
          <span className="text-[10px] sm:text-xs font-semibold text-[#475569] block">
            Room Staff
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">{roomReportsCount}</p>
        </div>
        <div className="p-3.5 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1">
          <span className="text-[10px] sm:text-xs font-semibold text-[#475569] block">
            Stock Staff
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B]">{stockReportsCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all' as const, label: `All (${staffReports.length})` },
            { id: 'room_management' as const, label: `Room Management (${roomReportsCount})` },
            { id: 'stock_report' as const, label: `Stock Report (${stockReportsCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDeptFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                deptFilter === tab.id
                  ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B]'
                  : 'bg-[#FBF5DF] text-[#1E293B] border-[#E5D8B0] hover:bg-[#FDF8E7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1E293B] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={pendingOnly}
            onChange={(e) => setPendingOnly(e.target.checked)}
            className="rounded border-[#E5D8B0] text-[#1E293B] focus:ring-gold-400"
          />
          <span>Pending review only</span>
        </label>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-8 sm:p-10 text-center space-y-4">
          <p className="text-sm font-semibold text-[#1E293B]">
            No staff reports match this view yet.
          </p>
          <p className="text-xs text-[#475569] max-w-md mx-auto">
            Reports submitted from the Room Management Staff portal or Stock Report Staff portal will appear here immediately.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/room-staff"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E293B] text-[#FDF8E7] text-xs font-semibold"
            >
              <span>Open Room Staff</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/stock-staff"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-[#1E293B] text-xs font-semibold"
            >
              <span>Open Stock Staff</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReports.map((report) => {
            const isRoom = report.department === 'room_management';
            return (
              <article
                key={report.id}
                className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          isRoom
                            ? 'bg-[#1E293B] text-[#E5C158]'
                            : 'bg-[#D4AF37]/25 text-[#1E293B]'
                        }`}
                      >
                        {isRoom ? (
                          <BedDouble className="w-3.5 h-3.5" />
                        ) : (
                          <Package className="w-3.5 h-3.5" />
                        )}
                        <span>{isRoom ? 'Room Management Staff' : 'Stock Report Staff'}</span>
                      </span>

                      {report.priority !== 'normal' && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            report.priority === 'urgent'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>{report.priority === 'urgent' ? 'Urgent' : 'Needs Attention'}</span>
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          report.status === 'reviewed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-white border border-[#E5D8B0] text-[#334155]'
                        }`}
                      >
                        {report.status === 'reviewed' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Reviewed</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>Pending Review</span>
                          </>
                        )}
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-[#1E293B]">
                      {report.title}
                    </h2>
                    <p className="text-xs text-[#475569]">
                      Reported by <strong className="text-[#1E293B]">{report.reportedBy}</strong> ·{' '}
                      {formatDateTime(report.createdAt)}
                    </p>
                  </div>

                  {report.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => markStaffReportReviewed(report.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-semibold transition-colors shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#E5C158]" />
                      <span>Mark Reviewed</span>
                    </button>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-[#1E293B] leading-relaxed bg-[#FDF8E7] border border-[#E5D8B0] rounded-xl p-3.5 whitespace-pre-line">
                  {report.summary}
                </p>

                {report.metrics && Object.keys(report.metrics).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(report.metrics).map(([label, val]) => (
                      <span
                        key={label}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] text-xs text-[#1E293B]"
                      >
                        <span className="text-[#475569]">{label}:</span>
                        <strong className="font-bold">{val}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
