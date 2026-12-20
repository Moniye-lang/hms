'use client';

import React from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import type { MaintenanceTask } from '@/store/types';

export default function AdminMaintenancePage() {
  const maintenanceTasks = useHotelStore((s) => s.maintenanceTasks);
  const updateMaintenanceStatus = useHotelStore((s) => s.updateMaintenanceStatus);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
            Hotel Upkeep
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">
            Hotel Maintenance &amp; Work Items
          </h1>
          <p className="text-xs sm:text-sm text-[#334155] font-light">
            Issues and repairs logged by hotel management workers for admin review.
          </p>
        </div>

        <Link
          href="/staff/maintenance"
          className="px-4 py-2.5 rounded-lg bg-[#1E293B] hover:bg-[#293548] text-[#FDF8E7] text-xs font-semibold self-start"
        >
          Open Worker Log Page &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {maintenanceTasks.map((task) => (
          <div
            key={task.id}
            className="p-5 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-[#FDF8E7] border border-[#E5D8B0] text-[10px] font-bold uppercase text-[#1E293B]">
                  {task.category}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    task.priority === 'high'
                      ? 'bg-rose-100 text-rose-800'
                      : task.priority === 'medium'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {task.priority} priority
                </span>
                <span className="text-[11px] text-[#334155]">
                  &bull; {task.location} &bull; Reported by {task.reportedBy}
                </span>
              </div>
              <h3 className="text-base font-bold text-[#1E293B]">{task.title}</h3>
              {task.notes && <p className="text-xs text-[#334155]">{task.notes}</p>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(['open', 'in_progress', 'resolved'] as MaintenanceTask['status'][]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => updateMaintenanceStatus(task.id, st)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold capitalize transition-all ${
                    task.status === st
                      ? 'bg-[#1E293B] text-[#FDF8E7]'
                      : 'bg-[#FDF8E7] border border-[#E5D8B0] text-[#1E293B] hover:bg-white'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
