'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useHotelStore } from '@/store';
import { RoleSwitcher } from './RoleSwitcher';
import { NotificationBell } from './NotificationBell';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { RotateCcw, Building2, Compass, ShieldAlert, X } from 'lucide-react';

export const Header: React.FC = () => {
  const pathname = usePathname();
  const resetDemoData = useHotelStore((state) => state.resetDemoData);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStandalonePortal =
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/room-staff') ||
    pathname?.startsWith('/stock-staff') ||
    pathname?.startsWith('/portal-access');

  if (isStandalonePortal) {
    return null;
  }

  // Only verified internal staff routes (blocked by middleware for customers) ever see staff header
  const isInternalRoute = pathname?.startsWith('/staff');

  if (!isInternalRoute) {
    const publicLinks = [
      { label: 'Home', href: '/' },
      { label: 'About', href: '/about' },
      { label: 'Rooms & Suites', href: '/rooms' },
      { label: 'Restaurant & Lounge', href: '/dining' },
      { label: 'Gallery', href: '/gallery' },
      { label: 'Amenities', href: '/amenities' },
      { label: 'Find Booking', href: '/manage' },
      { label: 'Contact', href: '/contact' },
    ];

    return (
      <header className="sticky top-0 z-40 w-full border-b border-[#E5D8B0] bg-[#FDF8E7]/95 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 sm:h-28 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center group shrink-0">
            <div className="w-14 h-14 sm:w-24 sm:h-24 rounded-xl overflow-hidden border border-[#D4AF37]/50 shadow-sm bg-[#0A0A0A] flex items-center justify-center p-0.5 transition-transform group-hover:scale-105">
              <img src="/logo.png" alt="PARAMOUNT PLACE" className="w-full h-full object-contain" />
            </div>
          </Link>

          {/* Desktop Customer Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-[#1E293B]">
            {publicLinks.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href === '/dining' && pathname === '/menu');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`py-1.5 px-1 transition-colors border-b-2 ${isActive
                    ? 'text-[#0F172A] border-[#B48A1E] font-bold'
                    : 'text-[#1E293B] border-transparent hover:text-[#8E7322] hover:border-[#B48A1E]'
                    }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2.5 rounded-lg border border-[#E5D8B0] bg-[#FBF5DF] text-[#1E293B] hover:bg-[#E5D8B0]/40 transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Animated Mobile Navigation Overlay (Does Not Push Page Down) */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden fixed inset-0 top-20 z-30 bg-[#1E293B]/35 backdrop-blur-xs"
              />
              <motion.nav
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="lg:hidden absolute top-full left-0 right-0 z-50 border-t border-b border-[#E5D8B0] bg-[#FDF8E7] px-4 py-4 space-y-1 shadow-xl"
              >
                {publicLinks.map((item, idx) => {
                  const isActive = pathname === item.href;
                  return (
                    <motion.div
                      key={item.href}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.03 }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`block px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${isActive
                            ? 'bg-[#1E293B] text-[#FDF8E7]'
                            : 'text-[#1E293B] hover:bg-[#FBF5DF]'
                          }`}
                      >
                        {item.label}
                      </Link>
                    </motion.div>
                  );
                })}
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: 0.2 }}
                >
                  <Link
                    href="/booking"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block mt-2 px-3 py-3 rounded-lg bg-[#D4AF37] text-[#1E293B] text-center text-xs font-bold uppercase tracking-wider"
                  >
                    Reserve Your Stay
                  </Link>
                </motion.div>
              </motion.nav>
            </>
          )}
        </AnimatePresence>
      </header>
    );
  }

  const handleConfirmReset = () => {
    resetDemoData();
    setIsResetModalOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[#E5D8B0] bg-[#FDF8E7]/95 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3.5 group">
            <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#D4AF37]/50 shadow-sm bg-[#0A0A0A] flex items-center justify-center p-0.5 transition-transform group-hover:scale-105">
              <img src="/logo.png" alt="PARAMOUNT PLACE" className="w-full h-full object-contain" />
            </div>
            <div>
              <span className="block font-serif text-base sm:text-lg font-bold tracking-wider text-[#1E293B] uppercase">
                PARAMOUNT PLACE
              </span>
              <span className="block text-[10px] tracking-widest text-gold-600 font-medium uppercase">
                Hotel &amp; Suites
              </span>
            </div>
          </Link>

          {/* Center Navigation Shortcuts */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#334155]">
            <Link
              href="/"
              className="hover:text-gold-700 transition-colors py-1 border-b-2 border-transparent hover:border-gold-500"
            >
              Public Hotel
            </Link>
            <Link
              href="/room-staff"
              className="hover:text-gold-700 transition-colors py-1 border-b-2 border-transparent hover:border-gold-500"
            >
              Room Staff
            </Link>
            <Link
              href="/stock-staff"
              className="hover:text-gold-700 transition-colors py-1 border-b-2 border-transparent hover:border-gold-500"
            >
              Stock Staff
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
              className="hidden lg:inline-flex text-xs border-charcoal-300 text-[#1E293B] hover:bg-ivory-200"
              leftIcon={<RotateCcw className="w-3.5 h-3.5 text-[#475569]" />}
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
          <div className="text-xs text-[#334155] leading-relaxed space-y-2">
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
