'use client';

import React, { useState, useMemo } from 'react';
import { useHotelStore } from '@/store';
import { initialStaffMembers } from '@/store/seedData';
import type {
  StaffMember,
  DemoRole,
  RolePermission,
  Department,
  AuditLogEntry,
} from '@/store/types';
import {
  ShieldCheck,
  Users,
  FileText,
  Search,
  Filter,
  CheckCircle2,
  Eye,
  Lock,
  ArrowRight,
  Building2,
  Phone,
  Mail,
  Calendar,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { formatDateTime, getRoleLabel, getDepartmentLabel } from '@/lib/formatters';

const ALL_ROLES: { role: DemoRole; label: string; department: string }[] = [
  { role: 'owner_admin', label: 'Owner / Administrator', department: 'Executive Management' },
  { role: 'gm', label: 'General Manager', department: 'Hotel Operations' },
  { role: 'receptionist', label: 'Front Desk Receptionist', department: 'Guest Services' },
  { role: 'restaurant_manager', label: 'Restaurant Manager / Chef', department: 'Food & Beverage' },
  { role: 'restaurant_staff', label: 'Restaurant Staff / Kitchen', department: 'Kitchen Operations' },
  { role: 'lounge_manager', label: 'Lounge Manager / Sommelier', department: 'Beverage Operations' },
  { role: 'lounge_staff', label: 'Lounge Bartender / Staff', department: 'Bar & Lounge' },
  { role: 'accountant', label: 'Financial Accountant / Auditor', department: 'Finance & Control' },
  { role: 'guest', label: 'Hotel Guest (Portal Access)', department: 'Self-Service Portal' },
];

const ALL_PERMISSIONS: { key: RolePermission; label: string; category: string }[] = [
  { key: 'manage_all', label: 'Full System Administration', category: 'Executive' },
  { key: 'manage_staff', label: 'Manage Staff & Roles', category: 'Executive' },
  { key: 'view_audit_logs', label: 'Inspect Security Audit Logs', category: 'Compliance' },
  { key: 'view_financials', label: 'View Financial Ledgers & Reports', category: 'Finance' },
  { key: 'process_payments', label: 'Process Folio & POS Payments', category: 'Finance' },
  { key: 'manage_reservations', label: 'Manage Bookings & Walk-Ins', category: 'Front Desk' },
  { key: 'checkin_checkout', label: 'Execute Check-In & Check-Out', category: 'Front Desk' },
  { key: 'manage_rooms', label: 'Room State & Housekeeping Control', category: 'Front Desk' },
  { key: 'manage_restaurant_menu', label: 'Manage Restaurant Menu & Recipes', category: 'Restaurant' },
  { key: 'take_restaurant_orders', label: 'Create & Service Restaurant Orders', category: 'Restaurant' },
  { key: 'process_kds', label: 'Kitchen Display System (KDS)', category: 'Restaurant' },
  { key: 'manage_lounge_menu', label: 'Manage Cocktail & Drinks Menu', category: 'Lounge' },
  { key: 'manage_lounge_tabs', label: 'Open & Settle Lounge Tabs', category: 'Lounge' },
  { key: 'manage_inventory', label: 'Stock Deductions, Restock & Wastage', category: 'Inventory' },
  { key: 'guest_self_service', label: 'Guest Web App Self-Service', category: 'Guest' },
];

export default function AdminPage() {
  const currentRole = useHotelStore((state) => state.currentRole);
  const currentUser = useHotelStore((state) => state.currentUser);
  const setRole = useHotelStore((state) => state.setRole);
  const auditLogs = useHotelStore((state) => state.auditLogs);
  const recordAudit = useHotelStore((state) => state.recordAudit);

  // Active top tab: 'directory' | 'rbac' | 'audit'
  const [activeTab, setActiveTab] = useState<'directory' | 'rbac' | 'audit'>('directory');

  // Staff Directory state
  const [staffList, setStaffList] = useState<StaffMember[]>(initialStaffMembers);
  const [staffSearch, setStaffSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);

  // Audit Logs state
  const [auditSearch, setAuditSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [auditDeptFilter, setAuditDeptFilter] = useState('all');

  // Filtered staff members
  const filteredStaff = useMemo(() => {
    return staffList.filter((s) => {
      if (departmentFilter !== 'all' && s.department !== departmentFilter) {
        return false;
      }
      if (staffSearch.trim()) {
        const q = staffSearch.toLowerCase();
        const matchesName = s.name.toLowerCase().includes(q);
        const matchesEmail = s.email.toLowerCase().includes(q);
        const matchesRole = s.role.toLowerCase().includes(q);
        return matchesName || matchesEmail || matchesRole;
      }
      return true;
    });
  }, [staffList, departmentFilter, staffSearch]);

  // Toggle staff active status
  const handleToggleStatus = (staffId: string) => {
    setStaffList((prev) =>
      prev.map((s) => {
        if (s.id === staffId) {
          const updated = { ...s, isActive: !s.isActive };
          recordAudit({
            userId: currentUser.id,
            userName: currentUser.name,
            role: currentRole,
            action: 'STAFF_STATUS_UPDATED',
            department: 'management',
            details: `Updated active status of ${s.name} to ${updated.isActive ? 'Active' : 'Inactive'}`,
            targetId: s.id,
          });
          return updated;
        }
        return s;
      })
    );
  };

  // Distinct audit actions for filter dropdown
  const uniqueAuditActions = useMemo(() => {
    const set = new Set<string>();
    auditLogs.forEach((log) => set.add(log.action));
    return Array.from(set);
  }, [auditLogs]);

  // Filtered audit logs
  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) {
        return false;
      }
      if (auditDeptFilter !== 'all' && entry.department !== auditDeptFilter) {
        return false;
      }
      if (auditSearch.trim()) {
        const q = auditSearch.toLowerCase();
        const matchesAction = entry.action.toLowerCase().includes(q);
        const matchesUser = entry.userName.toLowerCase().includes(q);
        const matchesDetails = entry.details.toLowerCase().includes(q);
        const matchesTarget = entry.targetId?.toLowerCase().includes(q);
        return matchesAction || matchesUser || matchesDetails || !!matchesTarget;
      }
      return true;
    });
  }, [auditLogs, actionFilter, auditDeptFilter, auditSearch]);

  const getRoleBadgeVariant = (role: DemoRole): 'gold' | 'info' | 'outline' | 'warning' | 'success' => {
    if (role === 'owner_admin') return 'gold';
    if (role === 'gm') return 'gold';
    if (role === 'accountant') return 'info';
    if (role === 'guest') return 'outline';
    return 'outline';
  };

  return (
    <div className="min-h-screen bg-ivory-100 flex flex-col">
      {/* Header Banner */}
      <div className="bg-white border-b border-ivory-300 shadow-sm sticky top-16 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-navy-900 text-gold-400 flex items-center justify-center border border-gold-500/30 shadow-sm">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-charcoal-900">
                  Staff Directory, RBAC &amp; Audit Trail
                </h1>
                <p className="text-xs text-charcoal-500">
                  Granular role-based access control, 10 seed staff profiles &amp; immutable event logging
                </p>
              </div>
            </div>

            {/* Current Active Role Indicator */}
            <div className="flex items-center gap-2.5 bg-ivory-200/80 px-3.5 py-2 rounded-xl border border-ivory-300 text-xs">
              <span className="text-charcoal-500 font-medium">Logged in as:</span>
              <span className="font-bold text-navy-900">{currentUser.name}</span>
              <Badge variant={getRoleBadgeVariant(currentRole)}>
                {getRoleLabel(currentRole)}
              </Badge>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-5 border-t border-ivory-200 pt-3">
            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'directory'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-charcoal-600 hover:bg-ivory-200 hover:text-charcoal-900'
              }`}
            >
              <Users className="w-4 h-4 text-gold-400" />
              Staff Directory ({staffList.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('rbac')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'rbac'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-charcoal-600 hover:bg-ivory-200 hover:text-charcoal-900'
              }`}
            >
              <Lock className="w-4 h-4 text-gold-400" />
              RBAC Permission Matrix (9 Roles)
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'audit'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-charcoal-600 hover:bg-ivory-200 hover:text-charcoal-900'
              }`}
            >
              <FileText className="w-4 h-4 text-gold-400" />
              Security Audit Trail ({auditLogs.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex-1">
        {/* TAB 1: STAFF DIRECTORY */}
        {activeTab === 'directory' && (
          <div className="space-y-4">
            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-xl border border-ivory-300 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search staff by name, email, or role..."
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-ivory-50 border border-ivory-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gold-500 text-charcoal-800"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs text-charcoal-500 font-medium whitespace-nowrap">
                  Department:
                </span>
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-ivory-50 border border-ivory-300 rounded-lg text-charcoal-800 focus:outline-none focus:ring-1 focus:ring-gold-500 cursor-pointer"
                >
                  <option value="all">All Departments</option>
                  <option value="management">Management</option>
                  <option value="front_desk">Front Desk</option>
                  <option value="restaurant">Restaurant</option>
                  <option value="lounge">Lounge</option>
                  <option value="accounting">Accounting</option>
                  <option value="housekeeping">Housekeeping</option>
                  <option value="guest">Guest</option>
                </select>
              </div>
            </div>

            {/* Staff Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStaff.map((staff) => (
                <div
                  key={staff.id}
                  className="bg-white rounded-xl border border-ivory-300 shadow-sm p-4 hover:shadow-md hover:border-gold-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-navy-900 text-gold-400 font-bold flex items-center justify-center text-sm shadow-sm border border-gold-500/30">
                          {staff.name
                            .split(' ')
                            .map((n) => n[0])
                            .slice(0, 2)
                            .join('')}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-charcoal-900 leading-tight">
                            {staff.name}
                          </h3>
                          <p className="text-[11px] text-charcoal-500 capitalize">
                            {getDepartmentLabel(staff.department)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleStatus(staff.id)}
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold cursor-pointer transition-colors ${
                          staff.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                        }`}
                        title="Click to toggle active status"
                      >
                        {staff.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </div>

                    <div className="space-y-1.5 py-2 border-t border-ivory-200 text-xs text-charcoal-600">
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-charcoal-400 shrink-0" />
                        <span className="truncate">{staff.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-charcoal-400 shrink-0" />
                        <span>{staff.phone}</span>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-ivory-100 flex items-center justify-between">
                      <span className="text-[11px] text-charcoal-500 font-medium">
                        Role: <Badge variant={getRoleBadgeVariant(staff.role)}>{getRoleLabel(staff.role)}</Badge>
                      </span>
                      <span className="text-[11px] text-gold-700 font-medium">
                        {staff.permissions.length} Permissions
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-ivory-200 flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedStaff(staff)}
                      className="flex-1 text-xs"
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      View Details
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRole(staff.role);
                      }}
                      className="text-xs"
                      title={`Switch active demo session to ${staff.name}`}
                      leftIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Switch Role
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: RBAC PERMISSION MATRIX */}
        {activeTab === 'rbac' && (
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-xl border border-ivory-300 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-charcoal-900 font-serif">
                    Granular 9-Role Permission Matrix
                  </h2>
                  <p className="text-xs text-charcoal-500">
                    Defines strict capability boundaries across executive, front desk, restaurant, lounge, finance, and guest roles.
                  </p>
                </div>
                <Badge variant="gold">Strict Enforcement</Badge>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-navy-900 text-white border-b border-navy-800">
                      <th className="py-3 px-3 font-semibold uppercase tracking-wider text-[11px] min-w-[200px]">
                        Capability / Permission
                      </th>
                      {ALL_ROLES.map((r) => (
                        <th
                          key={r.role}
                          className="py-3 px-2 text-center font-semibold text-[10px] uppercase tracking-wider whitespace-nowrap min-w-[85px]"
                        >
                          <div className="flex flex-col items-center">
                            <span>{r.label.split(' ')[0]}</span>
                            <span className="text-[9px] text-gold-400 font-normal">
                              ({r.role})
                            </span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-200 bg-white">
                    {ALL_PERMISSIONS.map((perm, idx) => (
                      <tr
                        key={perm.key}
                        className={idx % 2 === 0 ? 'bg-white' : 'bg-ivory-50/50'}
                      >
                        <td className="py-2.5 px-3 font-medium text-charcoal-900">
                          <div>
                            <span className="block font-semibold text-charcoal-900">
                              {perm.label}
                            </span>
                            <span className="text-[10px] text-charcoal-400 uppercase tracking-wider">
                              Category: {perm.category}
                            </span>
                          </div>
                        </td>

                        {ALL_ROLES.map((r) => {
                          const staffWithRole = initialStaffMembers.find(
                            (s) => s.role === r.role
                          );
                          const hasPermission =
                            staffWithRole?.permissions.includes(perm.key) ||
                            (staffWithRole?.permissions.includes('manage_all') &&
                              perm.key !== 'guest_self_service');

                          return (
                            <td key={r.role} className="py-2.5 px-2 text-center">
                              {hasPermission ? (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-700">
                                  ✓
                                </span>
                              ) : (
                                <span className="text-charcoal-300 font-bold">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: IMMUTABLE AUDIT TRAIL */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            {/* Filter controls */}
            <div className="bg-white p-4 rounded-xl border border-ivory-300 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search logs by action, user, or target..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-ivory-50 border border-ivory-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gold-500 text-charcoal-800"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <select
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-ivory-50 border border-ivory-300 rounded-lg text-charcoal-800 focus:outline-none focus:ring-1 focus:ring-gold-500 cursor-pointer"
                >
                  <option value="all">All Actions ({uniqueAuditActions.length})</option>
                  {uniqueAuditActions.map((act) => (
                    <option key={act} value={act}>
                      {act}
                    </option>
                  ))}
                </select>

                <select
                  value={auditDeptFilter}
                  onChange={(e) => setAuditDeptFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-ivory-50 border border-ivory-300 rounded-lg text-charcoal-800 focus:outline-none focus:ring-1 focus:ring-gold-500 cursor-pointer"
                >
                  <option value="all">All Departments</option>
                  <option value="front_desk">Front Desk</option>
                  <option value="restaurant">Restaurant</option>
                  <option value="lounge">Lounge</option>
                  <option value="accounting">Accounting</option>
                  <option value="management">Management</option>
                  <option value="housekeeping">Housekeeping</option>
                </select>

                <div className="text-xs text-charcoal-500 font-medium px-2 py-1 bg-ivory-200 rounded">
                  Showing {filteredAuditLogs.length} of {auditLogs.length}
                </div>
              </div>
            </div>

            {/* Audit Logs Table */}
            <div className="bg-white rounded-xl border border-ivory-300 shadow-sm overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Staff Member &amp; Role</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead className="min-w-[280px]">Details</TableHead>
                    <TableHead>Target ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAuditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-10 text-charcoal-400">
                        No audit log entries matching criteria.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAuditLogs.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-mono text-[11px] whitespace-nowrap text-charcoal-600">
                          {formatDateTime(entry.timestamp)}
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-semibold text-charcoal-900">
                            {entry.userName}
                          </div>
                          <span className="text-[10px] text-charcoal-500">
                            {getRoleLabel(entry.role)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-navy-50 text-navy-800 border border-navy-200">
                            {entry.action}
                          </span>
                        </TableCell>
                        <TableCell className="capitalize text-xs text-charcoal-600">
                          {entry.department}
                        </TableCell>
                        <TableCell className="text-xs text-charcoal-700 leading-snug">
                          {entry.details}
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-charcoal-500">
                          {entry.targetId || '—'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Staff Detail Modal */}
      {selectedStaff && (
        <Modal
          isOpen={!!selectedStaff}
          onClose={() => setSelectedStaff(null)}
          title={`Staff Profile: ${selectedStaff.name}`}
          description={`Assigned role: ${getRoleLabel(selectedStaff.role)}`}
          footer={
            <Button variant="ghost" size="sm" onClick={() => setSelectedStaff(null)}>
              Close
            </Button>
          }
        >
          <div className="space-y-4 text-xs py-2">
            <div className="grid grid-cols-2 gap-3 bg-ivory-50 p-3 rounded-lg border border-ivory-200">
              <div>
                <span className="text-charcoal-400 block text-[10px] uppercase">Email</span>
                <span className="font-semibold text-charcoal-900">{selectedStaff.email}</span>
              </div>
              <div>
                <span className="text-charcoal-400 block text-[10px] uppercase">Phone</span>
                <span className="font-semibold text-charcoal-900">{selectedStaff.phone}</span>
              </div>
              <div>
                <span className="text-charcoal-400 block text-[10px] uppercase">Department</span>
                <span className="font-semibold text-charcoal-900 capitalize">{selectedStaff.department}</span>
              </div>
              <div>
                <span className="text-charcoal-400 block text-[10px] uppercase">Status</span>
                <span className={`font-bold ${selectedStaff.isActive ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {selectedStaff.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-charcoal-900 mb-2">
                Assigned Permissions ({selectedStaff.permissions.length}):
              </h4>
              <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                {selectedStaff.permissions.map((p) => (
                  <span
                    key={p}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-gold-50 text-gold-800 border border-gold-200 font-mono"
                  >
                    ✓ {p}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
