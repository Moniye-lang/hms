'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { RoleSwitcher } from './RoleSwitcher';
import { NotificationBell } from './NotificationBell';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { RotateCcw, Building2, Compass, ShieldAlert } from 'lucide-react';

export const Header: React.FC = () => {
  const resetDemoData = useHotelStore((state) => state.resetDemoData);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const handleConfirmReset = () => {
    resetDemoData();
    setIsResetModalOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-ivory-300 bg-white/95 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#D4AF37]/40 shadow-sm bg-[#0A0A0A] flex items-center justify-center p-1 transition-transform group-hover:scale-105">
              <img src="/logo.png" alt="PARAMOUNT PLACE" className="w-full h-full object-contain" />
            </div>
            <div>
              <span className="block font-serif text-base sm:text-lg font-bold tracking-wider text-charcoal-900 uppercase">
                PARAMOUNT PLACE
              </span>
              <span className="block text-[10px] tracking-widest text-gold-600 font-medium uppercase">
                Hotel &amp; Apartments
              </span>
            </div>
          </Link>

          {/* Center Navigation Shortcuts */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-charcoal-600">
            <Link
              href="/"
              className="hover:text-gold-700 transition-colors py-1 border-b-2 border-transparent hover:border-gold-500"
            >
              Public Hotel
            </Link>
            <Link
              href="/staff/reception"
              className="hover:text-gold-700 transition-colors py-1 border-b-2 border-transparent hover:border-gold-500"
            >
              Staff Portal
            </Link>
            <Link
              href="/staff/reports"
              className="hover:text-gold-700 transition-colors py-1 border-b-2 border-transparent hover:border-gold-500"
            >
              Reports &amp; Analytics
            </Link>
            <Link
              href="/guest/dashboard"
              className="hover:text-gold-700 transition-colors py-1 border-b-2 border-transparent hover:border-gold-500"
            >
              Guest Portal
            </Link>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            <RoleSwitcher />
            <NotificationBell />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsResetModalOpen(true)}
              className="hidden lg:inline-flex text-xs border-charcoal-300 text-charcoal-700 hover:bg-ivory-200"
              leftIcon={<RotateCcw className="w-3.5 h-3.5 text-charcoal-500" />}
            >
              Reset Data
            </Button>
          </div>
        </div>
      </header>

      {/* Confirmation Modal for Reset Demo Data */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title="Reset Demo Data"
        description="Restore all application state back to factory demo defaults."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setIsResetModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmReset}>
              Reset State
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3 py-2">
          <div className="p-2 rounded-full bg-rose-50 text-rose-600 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="text-xs text-charcoal-600 leading-relaxed space-y-2">
            <p>
              This action will reset all room occupancy, orders, inventory levels, guest folios, and active stays back to the verified seed dataset.
            </p>
            <p className="font-semibold text-charcoal-800">
              Alexander Vance will be re-initialized in Room 304 with access code <code className="px-1.5 py-0.5 rounded bg-ivory-200 font-mono text-gold-800 font-bold">H7K4P9</code>.
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
};
