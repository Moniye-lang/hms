'use client';

import React from 'react';
import Link from 'next/link';
import { BedDouble, Package, ArrowRight } from 'lucide-react';

export default function StaffPortalHubPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 w-full">
      <div className="mb-8 space-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
          Paramount Place · Staff Portals
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">
          Select Your Staff Workspace
        </h1>
        <p className="text-sm text-[#334155]">
          Choose your dedicated staff portal below.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <Link
          href="/room-staff"
          className="group rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] hover:border-[#8E7322] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all shadow-sm hover:shadow-md"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#1E293B] text-[#E5C158] flex items-center justify-center">
              <BedDouble className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#1E293B]">
                Room Management Staff
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                Manage room occupancy, walk-in bookings, guest check-ins, check-outs, reservations, and housekeeping status.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E293B] group-hover:text-gold-700 transition-colors">
            <span>Open Room Staff Portal</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>

        <Link
          href="/stock-staff"
          className="group rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] hover:border-[#8E7322] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all shadow-sm hover:shadow-md"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#1E293B] text-[#E5C158] flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#1E293B]">
                Stock Report Staff
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                Track inventory levels, log restocks and wastage, monitor low-stock alerts, and audit stock movements.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E293B] group-hover:text-gold-700 transition-colors">
            <span>Open Stock Staff Portal</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </div>
    </div>
  );
}
