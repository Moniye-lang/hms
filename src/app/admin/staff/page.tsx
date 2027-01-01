'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useHotelStore } from '@/store';
import type { StaffMember } from '@/store/types';
import type { PortalKind } from '@/components/auth/PortalAuthGate';
import {
  Plus,
  UserCheck,
  UserX,
  ShieldCheck,
  Lock,
  Trash2,
  Eye,
  Loader2,
  AlertCircle,
  Check,
  X,
  Edit,
} from 'lucide-react';

interface PortalAccountItem {
  id: string;
  username: string;
  displayName: string;
  role: PortalKind;
  createdAt: string;
  updatedAt: string;
}

const ROLE_LABELS: Record<PortalKind, { label: string; route: string; badgeClass: string }> = {
  admin: {
    label: 'Admin',
    route: '/admin',
    badgeClass: 'bg-[#1E293B] text-[#E5C158] border border-[#D4AF37]/50',
  },
  room_staff: {
    label: 'Room Staff',
    route: '/room-staff',
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-200',
  },
  stock_staff: {
    label: 'Stock Staff',
    route: '/stock-staff',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
  },
  menu_admin: {
    label: 'Menu Admin',
    route: '/menu-admin',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-200',
  },
};

export default function AdminStaffPage() {
  // Portal login accounts (DB-managed)
  const [accounts, setAccounts] = useState<PortalAccountItem[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [accountError, setAccountError] = useState('');
  const [accountSuccess, setAccountSuccess] = useState('');

  // Create login form
  const [loginName, setLoginName] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginRole, setLoginRole] = useState<PortalKind>('room_staff');
  const [loginPassword, setLoginPassword] = useState('');
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creatingLogin, setCreatingLogin] = useState(false);

  // Edit name / username inline state (Portal Accounts)
  const [editAccountId, setEditAccountId] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [savingAccountEdit, setSavingAccountEdit] = useState(false);

  // Password reset inline state
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [savingReset, setSavingReset] = useState(false);

  // Two-step delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Team directory (hotel store)
  const staff = useHotelStore((s) => s.staffMembers);
  const addStaffMember = useHotelStore((s) => s.addStaffMember);
  const updateStaffMemberName = useHotelStore((s) => s.updateStaffMemberName);
  const toggleStaffMemberActive = useHotelStore((s) => s.toggleStaffMemberActive);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState<StaffMember['department']>('front_desk');
  const [editRosterId, setEditRosterId] = useState<string | null>(null);
  const [editRosterName, setEditRosterName] = useState('');

  const fetchAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const res = await fetch('/api/portal-auth/accounts', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && Array.isArray(data.accounts)) {
        setAccounts(data.accounts);
      } else {
        setAccountError(data.error || 'Could not load portal accounts.');
      }
    } catch {
      setAccountError('Could not connect to portal accounts API.');
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const adminCount = accounts.filter((a) => a.role === 'admin').length;

  const handleCreateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError('');
    setAccountSuccess('');

    if (loginUsername.trim().length < 3) {
      setAccountError('Username must be at least 3 characters.');
      return;
    }
    if (loginPassword.length < 8 || !/[A-Za-z]/.test(loginPassword) || !/\d/.test(loginPassword)) {
      setAccountError('Password must be at least 8 characters with letters and numbers.');
      return;
    }

    setCreatingLogin(true);
    try {
      const res = await fetch('/api/portal-auth/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: loginName.trim() || loginUsername.trim(),
          username: loginUsername.trim(),
          role: loginRole,
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccountError(data.error || 'Could not create portal login.');
        return;
      }

      setAccounts((prev) => [...prev, data.account]);
      setAccountSuccess(
        `Created ${ROLE_LABELS[loginRole].label} login for "${data.account.username}".`
      );
      setLoginName('');
      setLoginUsername('');
      setLoginPassword('');
    } catch {
      setAccountError('Network error while creating portal login.');
    } finally {
      setCreatingLogin(false);
    }
  };

  const handleSaveAccountName = async (id: string) => {
    setAccountError('');
    setAccountSuccess('');
    const cleanName = editDisplayName.trim();
    const cleanUser = editUsername.trim();
    if (!cleanName) {
      setAccountError('Full name cannot be empty.');
      return;
    }
    if (cleanUser.length < 3) {
      setAccountError('Username must be at least 3 characters.');
      return;
    }

    setSavingAccountEdit(true);
    try {
      const res = await fetch('/api/portal-auth/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          displayName: cleanName,
          username: cleanUser,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccountError(data.error || 'Could not update staff name.');
        return;
      }
      if (data.account) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === id ? data.account : a))
        );
      }
      setAccountSuccess(`Updated staff account to "${cleanName}" (${cleanUser}).`);
      setEditAccountId(null);
      setEditDisplayName('');
      setEditUsername('');
    } catch {
      setAccountError('Network error while updating account name.');
    } finally {
      setSavingAccountEdit(false);
    }
  };

  const handleResetPassword = async (id: string) => {
    setAccountError('');
    setAccountSuccess('');
    if (resetPassword.length < 8 || !/[A-Za-z]/.test(resetPassword) || !/\d/.test(resetPassword)) {
      setAccountError('New password must be at least 8 characters with letters and numbers.');
      return;
    }

    setSavingReset(true);
    try {
      const res = await fetch('/api/portal-auth/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, newPassword: resetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccountError(data.error || 'Could not update password.');
        return;
      }
      setAccountSuccess('Password updated successfully.');
      setResetId(null);
      setResetPassword('');
    } catch {
      setAccountError('Network error while updating password.');
    } finally {
      setSavingReset(false);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    setAccountError('');
    setAccountSuccess('');
    setDeletingId(id);
    try {
      const res = await fetch('/api/portal-auth/accounts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccountError(data.error || 'Could not delete account.');
        return;
      }
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      setConfirmDeleteId(null);
      setAccountSuccess('Portal login removed.');
    } catch {
      setAccountError('Network error while deleting account.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    addStaffMember({
      name: name.trim(),
      email: email.trim(),
      phone: '+234 800 000 0000',
      role: 'receptionist',
      department,
      isActive: true,
      permissions: ['manage_reservations'],
    });
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-10">
      {/* Page Header */}
      <div className="space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
          Access &amp; Team Directory
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">Staff Management</h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light">
          Create portal logins for Room Staff, Stock Staff, Menu Admins, and Hotel Admins, and
          maintain your hotel team directory.
        </p>
      </div>

      {/* SECTION 1: Portal Login Credentials (Database Managed) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#B48A1E]" />
              <span>Portal Login Credentials</span>
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Credentials are securely hashed and stored in your database. Admin accounts can sign
              in to every portal; staff accounts only open their assigned portal.
            </p>
          </div>
        </div>

        {accountError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{accountError}</span>
          </div>
        )}

        {accountSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>{accountSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => setAccountSuccess('')}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Create Portal Login Form */}
        <form
          onSubmit={handleCreateLogin}
          className="p-4 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-end"
        >
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Adebayo Ogunleye"
              value={loginName}
              onChange={(e) => setLoginName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
              Username / Email
            </label>
            <input
              type="text"
              required
              minLength={3}
              placeholder="e.g. frontdesk1"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
              Portal Role
            </label>
            <select
              value={loginRole}
              onChange={(e) => setLoginRole(e.target.value as PortalKind)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
            >
              <option value="room_staff">Room Staff (/room-staff)</option>
              <option value="stock_staff">Stock Staff (/stock-staff)</option>
              <option value="menu_admin">Menu Admin (/menu-admin)</option>
              <option value="admin">Admin (/admin)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
              Password (8+, letters &amp; numbers)
            </label>
            <div className="relative">
              <input
                type={showCreatePassword ? 'text' : 'password'}
                required
                minLength={8}
                placeholder="Set strong password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full min-h-[42px] pl-3.5 pr-10 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
              />
              <button
                type="button"
                onClick={() => setShowCreatePassword((p) => !p)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                aria-label={showCreatePassword ? 'Hide password' : 'Show password'}
              >
                <Eye className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={creatingLogin}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            {creatingLogin ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{creatingLogin ? 'Creating...' : 'Create Login'}</span>
          </button>
        </form>

        {/* Active Portal Accounts List */}
        <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6">
          {loadingAccounts ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#475569]">
              <Loader2 className="w-4 h-4 animate-spin text-gold-700" />
              <span>Loading portal accounts...</span>
            </div>
          ) : accounts.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#475569]">
              No portal logins created yet.
            </p>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {accounts.map((acc) => {
                  const roleMeta = ROLE_LABELS[acc.role];
                  const isLastAdmin = acc.role === 'admin' && adminCount <= 1;
                  const isEditingName = editAccountId === acc.id;
                  const isResetting = resetId === acc.id;
                  const isConfirmingDelete = confirmDeleteId === acc.id;

                  return (
                    <div
                      key={acc.id}
                      className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-[#1E293B] truncate">{acc.displayName}</p>
                          <p className="text-[11px] font-mono text-[#475569] truncate">
                            {acc.username}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.label} · {roleMeta.route}
                        </span>
                      </div>

                      {isEditingName ? (
                        <div className="space-y-2 pt-2 border-t border-[#E5D8B0]/60">
                          <input
                            type="text"
                            placeholder="Full name"
                            value={editDisplayName}
                            onChange={(e) => setEditDisplayName(e.target.value)}
                            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E5D8B0] bg-white text-xs text-[#1E293B]"
                          />
                          <input
                            type="text"
                            minLength={3}
                            placeholder="Username"
                            value={editUsername}
                            onChange={(e) => setEditUsername(e.target.value)}
                            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E5D8B0] bg-white font-mono text-xs text-[#1E293B]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={savingAccountEdit}
                              onClick={() => handleSaveAccountName(acc.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] font-semibold text-[11px] cursor-pointer"
                            >
                              {savingAccountEdit ? 'Saving...' : 'Save Name'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditAccountId(null);
                                setEditDisplayName('');
                                setEditUsername('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[#475569] text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : isResetting ? (
                        <div className="flex items-center gap-2 pt-2 border-t border-[#E5D8B0]/60">
                          <input
                            type="password"
                            minLength={8}
                            placeholder="New password (8+, A-Z & 0-9)"
                            value={resetPassword}
                            onChange={(e) => setResetPassword(e.target.value)}
                            className="flex-1 min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E5D8B0] bg-white text-xs text-[#1E293B]"
                          />
                          <button
                            type="button"
                            disabled={savingReset}
                            onClick={() => handleResetPassword(acc.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] font-semibold text-[11px] cursor-pointer"
                          >
                            {savingReset ? '...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetId(null);
                              setResetPassword('');
                            }}
                            className="px-2 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[#475569] text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5D8B0]/60">
                          <button
                            type="button"
                            onClick={() => {
                              setEditAccountId(acc.id);
                              setEditDisplayName(acc.displayName);
                              setEditUsername(acc.username);
                              setResetId(null);
                              setConfirmDeleteId(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[11px] font-semibold text-[#1E293B] cursor-pointer"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Edit Name</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setResetId(acc.id);
                              setResetPassword('');
                              setEditAccountId(null);
                              setConfirmDeleteId(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[11px] font-semibold text-[#1E293B] cursor-pointer"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Reset Password</span>
                          </button>

                          {!isLastAdmin &&
                            (isConfirmingDelete ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === acc.id}
                                  onClick={() => handleDeleteAccount(acc.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  {deletingId === acc.id ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[11px] text-[#475569] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(acc.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5D8B0] text-[#334155]">
                      <th className="py-2.5 pr-4 font-semibold">Staff Name</th>
                      <th className="py-2.5 pr-4 font-semibold">Username</th>
                      <th className="py-2.5 pr-4 font-semibold">Portal Access</th>
                      <th className="py-2.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5D8B0]/60">
                    {accounts.map((acc) => {
                      const roleMeta = ROLE_LABELS[acc.role];
                      const isLastAdmin = acc.role === 'admin' && adminCount <= 1;
                      const isEditingName = editAccountId === acc.id;
                      const isResetting = resetId === acc.id;
                      const isConfirmingDelete = confirmDeleteId === acc.id;

                      return (
                        <tr key={acc.id}>
                          <td className="py-3 pr-4 font-semibold text-[#1E293B]">
                            {isEditingName ? (
                              <input
                                type="text"
                                value={editDisplayName}
                                onChange={(e) => setEditDisplayName(e.target.value)}
                                placeholder="Full name"
                                className="w-44 px-2.5 py-1.5 rounded-lg border border-[#D4AF37] bg-white text-xs text-[#1E293B] focus:outline-none"
                              />
                            ) : (
                              acc.displayName
                            )}
                          </td>
                          <td className="py-3 pr-4 font-mono text-[#334155]">
                            {isEditingName ? (
                              <input
                                type="text"
                                minLength={3}
                                value={editUsername}
                                onChange={(e) => setEditUsername(e.target.value)}
                                placeholder="Username"
                                className="w-40 px-2.5 py-1.5 rounded-lg border border-[#D4AF37] bg-white font-mono text-xs text-[#1E293B] focus:outline-none"
                              />
                            ) : (
                              acc.username
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${roleMeta.badgeClass}`}
                            >
                              {roleMeta.label} ({roleMeta.route})
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {isEditingName ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={savingAccountEdit}
                                  onClick={() => handleSaveAccountName(acc.id)}
                                  className="px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] font-semibold text-[11px] cursor-pointer"
                                >
                                  {savingAccountEdit ? 'Saving...' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditAccountId(null);
                                    setEditDisplayName('');
                                    setEditUsername('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[#475569] text-[11px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : isResetting ? (
                              <div className="inline-flex items-center gap-2">
                                <input
                                  type="password"
                                  minLength={8}
                                  placeholder="New password (8+, A-Z & 0-9)"
                                  value={resetPassword}
                                  onChange={(e) => setResetPassword(e.target.value)}
                                  className="w-44 px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-xs text-[#1E293B]"
                                />
                                <button
                                  type="button"
                                  disabled={savingReset}
                                  onClick={() => handleResetPassword(acc.id)}
                                  className="px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] font-semibold text-[11px] cursor-pointer"
                                >
                                  {savingReset ? 'Saving...' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetId(null);
                                    setResetPassword('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[#475569] text-[11px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditAccountId(acc.id);
                                    setEditDisplayName(acc.displayName);
                                    setEditUsername(acc.username);
                                    setResetId(null);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] hover:bg-white text-[11px] font-semibold text-[#1E293B] transition-colors cursor-pointer"
                                >
                                  <Edit className="w-3 h-3" />
                                  <span>Edit Name</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetId(acc.id);
                                    setResetPassword('');
                                    setEditAccountId(null);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] hover:bg-white text-[11px] font-semibold text-[#1E293B] transition-colors cursor-pointer"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>Reset Password</span>
                                </button>

                                {isLastAdmin ? (
                                  <span className="text-[11px] text-[#64748B] px-2">
                                    Primary Admin
                                  </span>
                                ) : isConfirmingDelete ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingId === acc.id}
                                      onClick={() => handleDeleteAccount(acc.id)}
                                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      {deletingId === acc.id ? 'Deleting...' : 'Confirm Delete'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[11px] text-[#475569] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(acc.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Delete</span>
                                  </button>
                                )}
                              </div>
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
      </section>

      {/* SECTION 2: Operational Team Directory */}
      <section className="space-y-4 pt-4 border-t border-[#E5D8B0]">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B]">Team Directory</h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Track hotel staff roster across Front Desk, Restaurant, Lounge, Management, and
            Accounting.
          </p>
        </div>

        {/* Add Staff Form */}
        <form
          onSubmit={handleAddStaff}
          className="p-4 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end"
        >
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Tunde Bakare"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
              Email
            </label>
            <input
              type="email"
              required
              placeholder="tunde@paramountplace.ng"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
              Department
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as StaffMember['department'])}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
            >
              <option value="front_desk">Front Desk</option>
              <option value="restaurant">Restaurant</option>
              <option value="lounge">Lounge</option>
              <option value="management">Management</option>
              <option value="accounting">Accounting</option>
            </select>
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E5C158]" />
            <span>Add to Roster</span>
          </button>
        </form>

        {/* Staff Directory */}
        <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6">
          {/* Mobile Staff Cards */}
          <div className="md:hidden space-y-3">
            {staff.map((member) => {
              const isEditingRoster = editRosterId === member.id;
              return (
                <div
                  key={member.id}
                  className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {isEditingRoster ? (
                        <input
                          type="text"
                          value={editRosterName}
                          onChange={(e) => setEditRosterName(e.target.value)}
                          placeholder="Full name"
                          className="w-full min-h-[34px] px-2.5 py-1 rounded-lg border border-[#D4AF37] bg-white text-xs text-[#1E293B]"
                        />
                      ) : (
                        <p className="font-bold text-[#1E293B] truncate">{member.name}</p>
                      )}
                      <p className="text-[11px] text-[#475569] truncate mt-0.5">{member.email}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        member.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-charcoal-200 text-[#1E293B]'
                      }`}
                    >
                      {member.isActive ? (
                        <UserCheck className="w-3 h-3" />
                      ) : (
                        <UserX className="w-3 h-3" />
                      )}
                      {member.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5D8B0]/60">
                    <span className="capitalize text-[11px] font-medium text-[#334155]">
                      {member.department.replace('_', ' ')}
                    </span>
                    {isEditingRoster ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (editRosterName.trim()) {
                              updateStaffMemberName(member.id, editRosterName.trim());
                            }
                            setEditRosterId(null);
                            setEditRosterName('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] text-[11px] font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditRosterId(null);
                            setEditRosterName('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[11px] text-[#475569] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditRosterId(member.id);
                            setEditRosterName(member.name);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[11px] font-semibold text-[#1E293B] cursor-pointer"
                        >
                          <Edit className="w-3 h-3" />
                          <span>Rename</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleStaffMemberActive(member.id)}
                          className="px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[11px] font-semibold text-[#1E293B] cursor-pointer"
                        >
                          {member.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Staff Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5D8B0] text-[#334155]">
                  <th className="py-2.5 pr-4 font-semibold">Name</th>
                  <th className="py-2.5 pr-4 font-semibold">Email</th>
                  <th className="py-2.5 pr-4 font-semibold">Department</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D8B0]/60">
                {staff.map((member) => {
                  const isEditingRoster = editRosterId === member.id;
                  return (
                    <tr key={member.id}>
                      <td className="py-3 pr-4 font-semibold text-[#1E293B]">
                        {isEditingRoster ? (
                          <input
                            type="text"
                            value={editRosterName}
                            onChange={(e) => setEditRosterName(e.target.value)}
                            placeholder="Full name"
                            className="w-48 px-2.5 py-1.5 rounded-lg border border-[#D4AF37] bg-white text-xs text-[#1E293B] focus:outline-none"
                          />
                        ) : (
                          member.name
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[#334155]">{member.email}</td>
                      <td className="py-3 pr-4 capitalize text-[#1E293B]">
                        {member.department.replace('_', ' ')}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            member.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-charcoal-200 text-[#1E293B]'
                          }`}
                        >
                          {member.isActive ? (
                            <UserCheck className="w-3 h-3" />
                          ) : (
                            <UserX className="w-3 h-3" />
                          )}
                          {member.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {isEditingRoster ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (editRosterName.trim()) {
                                  updateStaffMemberName(member.id, editRosterName.trim());
                                }
                                setEditRosterId(null);
                                setEditRosterName('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] text-[11px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditRosterId(null);
                                setEditRosterName('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-[#E5D8B0] bg-white text-[11px] text-[#475569] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditRosterId(member.id);
                                setEditRosterName(member.name);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] hover:bg-white text-[11px] font-semibold text-[#1E293B] transition-colors cursor-pointer"
                            >
                              <Edit className="w-3 h-3" />
                              <span>Edit Name</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleStaffMemberActive(member.id)}
                              className="px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] hover:bg-white text-[11px] font-semibold text-[#1E293B] transition-colors cursor-pointer"
                            >
                              {member.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
