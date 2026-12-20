'use client';

import React, { useState } from 'react';
import { useHotelStore } from '@/store';
import type { MaintenanceTask } from '@/store/types';
import { Sliders, Plus, CheckCircle2 } from 'lucide-react';

export default function StaffMaintenancePage() {
  const maintenanceTasks = useHotelStore((s) => s.maintenanceTasks);
  const addMaintenanceTask = useHotelStore((s) => s.addMaintenanceTask);
  const currentUser = useHotelStore((s) => s.currentUser);

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<MaintenanceTask['category']>('General');
  const [priority, setPriority] = useState<MaintenanceTask['priority']>('medium');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) return;
    addMaintenanceTask({
      title: title.trim(),
      location: location.trim(),
      category,
      priority,
      reportedBy: currentUser?.name || 'Hotel Staff',
      notes: notes.trim() || undefined,
    });
    setTitle('');
    setLocation('');
    setNotes('');
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="space-y-1 pb-4 border-b border-[#E5D8B0]">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
          Hotel Management Worker Portal
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B] flex items-center gap-2.5">
          <Sliders className="w-6 h-6 text-gold-700" />
          <span>Hotel Maintenance &amp; Work Log</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light">
          Log repairs, room issues, or facility items that need attention. All entries appear immediately on the Admin Dashboard.
        </p>
      </div>

      {/* Report Issue Form */}
      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-4"
      >
        <h2 className="text-base font-bold text-[#1E293B]">Report Item to Work On</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#1E293B]">Issue Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Shower pressure low"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#1E293B]">Location / Room *</label>
            <input
              type="text"
              required
              placeholder="e.g. Room 104 or Pool Deck"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#1E293B]">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaintenanceTask['category'])}
              className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B]"
            >
              <option value="General">General</option>
              <option value="Electrical">Electrical</option>
              <option value="Plumbing">Plumbing</option>
              <option value="AC & Cooling">AC &amp; Cooling</option>
              <option value="Housekeeping">Housekeeping</option>
              <option value="Pool & Grounds">Pool &amp; Grounds</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#1E293B]">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as MaintenanceTask['priority'])}
              className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B]"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-[#1E293B]">Notes (Optional)</label>
          <input
            type="text"
            placeholder="Any extra details for the maintenance team or admin..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B]"
          />
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#1E293B] hover:bg-[#293548] text-[#FDF8E7] text-xs font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Submit to Admin</span>
          </button>

          {submitted && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" /> Logged for Admin review
            </span>
          )}
        </div>
      </form>

      {/* Logged Items */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-[#1E293B]">
          Submitted Work Items ({maintenanceTasks.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {maintenanceTasks.map((task) => (
            <div
              key={task.id}
              className="p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase text-gold-700">{task.category}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FDF8E7] border border-[#E5D8B0] text-[10px] font-semibold capitalize text-charcoal-800">
                  {task.status.replace('_', ' ')}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#1E293B]">{task.title}</h3>
              <p className="text-xs text-[#334155]">
                Location: <strong>{task.location}</strong> &bull; Priority: <span className="capitalize">{task.priority}</span>
              </p>
              {task.notes && <p className="text-xs text-[#475569]">{task.notes}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
