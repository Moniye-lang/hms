'use client';

import React, { useState } from 'react';
import { useHotelStore } from '@/store';
import type { StaffMember } from '@/store/types';
import { Plus, UserCheck, UserX } from 'lucide-react';

export default function AdminStaffPage() {
  const staff = useHotelStore((s) => s.staffMembers);
  const addStaffMember = useHotelStore((s) => s.addStaffMember);
  const toggleStaffMemberActive = useHotelStore((s) => s.toggleStaffMemberActive);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState<StaffMember['department']>('front_desk');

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

  const toggleActive = (id: string) => {
    toggleStaffMemberActive(id);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
          Team Directory
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">Staff Management</h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light">
          Add staff members and manage active access across Front Desk, Restaurant, Lounge, and Management.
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
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <Plus className="w-4 h-4 text-[#E5C158]" />
          <span>Add Staff</span>
        </button>
      </form>

      {/* Staff Directory */}
      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6">
        {/* Mobile Staff Cards */}
        <div className="md:hidden space-y-3">
          {staff.map((member) => (
            <div
              key={member.id}
              className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-2.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#1E293B] truncate">{member.name}</p>
                  <p className="text-[11px] text-[#475569] truncate">{member.email}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                    member.isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-charcoal-200 text-[#1E293B]'
                  }`}
                >
                  {member.isActive ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                  {member.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#E5D8B0]/60">
                <span className="capitalize text-[11px] font-medium text-[#334155]">
                  {member.department.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={() => toggleActive(member.id)}
                  className="px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[11px] font-semibold text-[#1E293B]"
                >
                  {member.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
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
              {staff.map((member) => (
                <tr key={member.id}>
                  <td className="py-3 pr-4 font-semibold text-[#1E293B]">{member.name}</td>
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
                      {member.isActive ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                      {member.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(member.id)}
                      className="px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] hover:bg-white text-[11px] font-semibold text-[#1E293B] transition-colors"
                    >
                      {member.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
