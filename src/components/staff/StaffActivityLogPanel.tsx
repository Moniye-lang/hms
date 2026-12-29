'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  History,
  Search,
  RotateCcw,
  Clock,
  ShieldCheck,
  Loader2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { formatDateTime } from '@/lib/formatters';
import { STAFF_LOG_UPDATED_EVENT } from '@/lib/logStaffActivity';
import type { PortalKind } from '@/components/auth/PortalAuthGate';

export type StaffLogCategory =
  | 'auth'
  | 'booking'
  | 'room'
  | 'stock'
  | 'report'
  | 'account'
  | 'maintenance';

export interface StaffActivityLogItem {
  id: string;
  timestamp: string;
  actorUsername: string;
  actorName: string;
  portal: PortalKind;
  category: StaffLogCategory;
  action: string;
  details: string;
  targetRef?: string;
}

interface StaffActivityLogPanelProps {
  scope: 'all' | 'room_staff' | 'stock_staff' | 'menu_admin';
  title?: string;
  subtitle?: string;
  compactHeader?: boolean;
}

const PORTAL_META: Record<PortalKind, { label: string; badgeClass: string }> = {
  admin: {
    label: 'Admin',
    badgeClass: 'bg-[#1E293B] text-[#E5C158] border border-[#D4AF37]/40',
  },
  room_staff: {
    label: 'Room Staff',
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-200',
  },
  stock_staff: {
    label: 'Stock Staff',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
  },
  menu_admin: {
    label: 'Menu Admin',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-200',
  },
};

const CATEGORY_META: Record<StaffLogCategory, { label: string; badgeClass: string }> = {
  auth: {
    label: 'Access',
    badgeClass: 'bg-slate-100 text-slate-800 border border-slate-200',
  },
  booking: {
    label: 'Booking',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-200',
  },
  room: {
    label: 'Room',
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-200',
  },
  stock: {
    label: 'Stock',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
  },
  report: {
    label: 'Report',
    badgeClass: 'bg-purple-100 text-purple-900 border border-purple-200',
  },
  account: {
    label: 'Account',
    badgeClass: 'bg-[#FBF5DF] text-[#926C15] border border-[#D4AF37]/50',
  },
  maintenance: {
    label: 'Maintenance',
    badgeClass: 'bg-rose-100 text-rose-900 border border-rose-200',
  },
};

function escapeCsvCell(value: string | undefined): string {
  const safe = String(value ?? '').replace(/"/g, '""');
  return `"${safe}"`;
}

export const StaffActivityLogPanel: React.FC<StaffActivityLogPanelProps> = ({
  scope,
  title = 'Staff Log History',
  subtitle = 'Complete chronological history of staff sign-ins, room changes, transfer decisions, stock updates, and reports.',
  compactHeader = false,
}) => {
  const [logs, setLogs] = useState<StaffActivityLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [portalFilter, setPortalFilter] = useState<string>(scope === 'all' ? 'all' : scope);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchLogs = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const params = new URLSearchParams();
        params.set('limit', '300');
        if (scope !== 'all') {
          params.set('portal', scope);
        } else if (portalFilter !== 'all') {
          params.set('portal', portalFilter);
        }

        const res = await fetch(`/api/staff-logs?${params.toString()}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Could not load activity log history.');
          return;
        }
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      } catch {
        setError('Unable to reach activity log server.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [scope, portalFilter]
  );

  useEffect(() => {
    void fetchLogs(false);
  }, [fetchLogs]);

  // Auto-refresh on live staff activity events and every 15s while visible
  useEffect(() => {
    const onUpdated = () => {
      void fetchLogs(true);
    };
    window.addEventListener(STAFF_LOG_UPDATED_EVENT, onUpdated);

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchLogs(true);
      }
    }, 15_000);

    return () => {
      window.removeEventListener(STAFF_LOG_UPDATED_EVENT, onUpdated);
      clearInterval(timer);
    };
  }, [fetchLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.actorUsername.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q) ||
        (entry.targetRef && entry.targetRef.toLowerCase().includes(q))
      );
    });
  }, [logs, categoryFilter, searchQuery]);

  const stats = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    let todayCount = 0;
    let authCount = 0;
    let opsCount = 0;

    for (const item of logs) {
      if (item.timestamp.slice(0, 10) === todayPrefix) todayCount += 1;
      if (item.category === 'auth') authCount += 1;
      else opsCount += 1;
    }

    return {
      total: logs.length,
      todayCount,
      authCount,
      opsCount,
    };
  }, [logs]);

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const headers = [
      'Timestamp',
      'Staff Name',
      'Username',
      'Portal',
      'Category',
      'Action',
      'Reference',
      'Details',
    ];
    const rows = filteredLogs.map((l) =>
      [
        l.timestamp,
        l.actorName,
        l.actorUsername,
        PORTAL_META[l.portal]?.label || l.portal,
        CATEGORY_META[l.category]?.label || l.category,
        l.action,
        l.targetRef || '',
        l.details,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `paramount-staff-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 font-sans text-[#1E293B]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          {!compactHeader && (
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
              Audit &amp; Shift Accountability
            </span>
          )}
          <h2
            className={`${
              compactHeader ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
            } font-bold text-[#1E293B] flex items-center gap-2.5`}
          >
            <History className="w-5 h-5 sm:w-6 sm:h-6 text-[#B48A1E] shrink-0" />
            <span>{title}</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchLogs(true)}
            disabled={refreshing}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-xs font-semibold text-[#1E293B] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className={`w-3.5 h-3.5 text-gold-700 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>Export CSV</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Total Recorded Logs
          </span>
          <p className="text-2xl font-bold text-[#1E293B]">{stats.total}</p>
          <span className="text-[11px] text-[#475569] block">Saved in database</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Actions Today
          </span>
          <p className="text-2xl font-bold text-emerald-700">{stats.todayCount}</p>
          <span className="text-[11px] text-[#475569] block">Current date activity</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Sign-Ins / Outs
          </span>
          <p className="text-2xl font-bold text-[#1E293B]">{stats.authCount}</p>
          <span className="text-[11px] text-[#475569] block">Portal access events</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Operational Actions
          </span>
          <p className="text-2xl font-bold text-[#B48A1E]">{stats.opsCount}</p>
          <span className="text-[11px] text-[#475569] block">Rooms, bookings &amp; stock</span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E5D8B0] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-lg">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gold-700" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by staff name, username, room, booking ref, item, or action..."
            className="w-full min-h-[42px] pl-10 pr-3.5 py-2 text-xs sm:text-sm border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] placeholder:text-[#64748B] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {scope === 'all' && (
            <select
              value={portalFilter}
              onChange={(e) => setPortalFilter(e.target.value)}
              aria-label="Filter by portal"
              className="min-h-[42px] px-3 py-2 text-xs sm:text-sm border border-[#E5D8B0] rounded-xl bg-[#FDF8E7] text-[#1E293B] font-medium focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
            >
              <option value="all">All Portals</option>
              <option value="room_staff">Room Staff</option>
              <option value="stock_staff">Stock Staff</option>
              <option value="menu_admin">Menu Admin</option>
              <option value="admin">Admin</option>
            </select>
          )}

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[42px] px-3 py-2 text-xs sm:text-sm border border-[#E5D8B0] rounded-xl bg-[#FDF8E7] text-[#1E293B] font-medium focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
          >
            <option value="all">All Categories</option>
            <option value="auth">Sign-In / Sign-Out</option>
            <option value="booking">Bookings &amp; Transfers</option>
            <option value="room">Rooms &amp; Housekeeping</option>
            <option value="stock">Stock &amp; Inventory</option>
            <option value="report">Staff Reports</option>
            {scope === 'all' && <option value="account">Portal Accounts</option>}
            {scope === 'all' && <option value="maintenance">Maintenance</option>}
          </select>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Logs Content */}
      <div className="bg-white rounded-2xl border border-[#E5D8B0] shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2.5 text-xs text-[#475569]">
            <Loader2 className="w-6 h-6 animate-spin text-gold-700" />
            <span>Loading activity log history...</span>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <History className="w-9 h-9 mx-auto text-[#475569] opacity-40" />
            <p className="text-sm font-bold text-[#1E293B]">No log entries found yet</p>
            <p className="text-xs text-[#64748B] max-w-md mx-auto">
              Staff sign-ins, booking decisions, room status updates, stock changes, and submitted
              reports will appear here automatically in real time.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card Feed */}
            <div className="md:hidden divide-y divide-[#E5D8B0]/60">
              {filteredLogs.map((entry) => {
                const portalMeta = PORTAL_META[entry.portal] || PORTAL_META.room_staff;
                const catMeta = CATEGORY_META[entry.category] || CATEGORY_META.room;
                return (
                  <div key={entry.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[#1E293B] text-sm">{entry.action}</p>
                        <p className="text-[11px] text-[#475569] flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{formatDateTime(entry.timestamp)}</span>
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                    </div>

                    <p className="text-[#334155] leading-relaxed">{entry.details}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5D8B0]/50">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[#1E293B]">{entry.actorName}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">
                          @{entry.actorUsername}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {entry.targetRef && (
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#FBF5DF] border border-[#E5D8B0] text-[#1E293B]">
                            {entry.targetRef}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${portalMeta.badgeClass}`}
                        >
                          {portalMeta.label}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Audit Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FBF5DF] border-b border-[#E5D8B0] text-[11px] uppercase tracking-wider text-[#475569] font-semibold">
                    <th className="py-3.5 px-4">Date &amp; Time</th>
                    <th className="py-3.5 px-4">Staff Member</th>
                    <th className="py-3.5 px-4">Portal</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Action &amp; Details</th>
                    <th className="py-3.5 px-4 text-right">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D8B0]/60">
                  {filteredLogs.map((entry) => {
                    const portalMeta = PORTAL_META[entry.portal] || PORTAL_META.room_staff;
                    const catMeta = CATEGORY_META[entry.category] || CATEGORY_META.room;
                    return (
                      <tr key={entry.id} className="hover:bg-[#FDF8E7]/70 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-[11px] text-[#475569] whitespace-nowrap align-top">
                          {formatDateTime(entry.timestamp)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap align-top">
                          <p className="font-semibold text-[#1E293B]">{entry.actorName}</p>
                          <p className="font-mono text-[10px] text-[#64748B]">
                            @{entry.actorUsername}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap align-top">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${portalMeta.badgeClass}`}
                          >
                            {portalMeta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap align-top">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${catMeta.badgeClass}`}
                          >
                            {catMeta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top max-w-md">
                          <p className="font-bold text-[#1E293B]">{entry.action}</p>
                          <p className="text-[#475569] mt-0.5 leading-relaxed">{entry.details}</p>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap align-top">
                          {entry.targetRef ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] font-mono text-[11px] font-bold text-[#1E293B]">
                              {entry.targetRef}
                            </span>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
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

      {/* Footer Accountability Note */}
      <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
        <ShieldCheck className="w-3.5 h-3.5 text-gold-700 shrink-0" />
        <span>
          Showing {filteredLogs.length} of {logs.length} database-backed log entries (newest first).
        </span>
      </div>
    </div>
  );
};
