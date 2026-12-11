'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getRoleLabel } from '@/lib/formatters';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Compass,
} from 'lucide-react';

export const PublicFooter: React.FC = () => {
  const currentRole = useHotelStore((state) => state.currentRole);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail.trim().includes('@')) {
      setIsSubscribed(true);
      setNewsletterEmail('');
    }
  };

  return (
    <footer className="bg-navy-950 text-ivory-200 border-t border-gold-500/20 pt-16 pb-12 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-navy-800">
          {/* Brand & Monogram */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#D4AF37]/40 shadow-md bg-[#0A0A0A] flex items-center justify-center p-1.5">
                <img src="/logo.png" alt="PARAMOUNT PLACE" className="w-full h-full object-contain" />
              </div>
              <div>
                <span className="block font-serif text-lg font-bold tracking-wider text-ivory-50 uppercase">
                  PARAMOUNT PLACE
                </span>
                <span className="block text-[10px] tracking-widest text-gold-500 font-medium uppercase">
                  Hotel &amp; Apartments &bull; Ibadan
                </span>
              </div>
            </div>
            <p className="text-xs text-ivory-400 leading-relaxed font-light">
              A calm sanctuary of modern hospitality in Ibadan, Oyo State, Nigeria. Featuring 14 curated rooms (101–204) and 3 private apartments, alongside a swimming pool, lounge, restaurant, and gym.
            </p>
            <div className="flex items-center gap-2 text-xs text-gold-400/90 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Boutique Luxury Hospitality • Ibadan, Oyo State</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-gold-400">
              The Hotel
            </h4>
            <ul className="space-y-2 text-xs text-ivory-300">
              <li>
                <Link href="/about" className="hover:text-gold-300 transition-colors">
                  About Paramount Place
                </Link>
              </li>
              <li>
                <Link href="/rooms" className="hover:text-gold-300 transition-colors">
                  14 Rooms &amp; 3 Apartments
                </Link>
              </li>
              <li>
                <Link href="/dining" className="hover:text-gold-300 transition-colors">
                  Restaurant &amp; Lounge
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-gold-300 transition-colors">
                  Gallery
                </Link>
              </li>
              <li>
                <Link href="/amenities" className="hover:text-gold-300 transition-colors">
                  Curated Amenities &amp; Services
                </Link>
              </li>
              <li>
                <Link href="/booking" className="hover:text-[#D4AF37] transition-colors font-semibold text-[#DFB76C]">
                  Single-Step Online Reservation
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-gold-300 transition-colors">
                  Concierge Inquiries &amp; Location
                </Link>
              </li>
            </ul>
          </div>

          {/* Location & Concierge Desk */}
          <div className="space-y-3">
            <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-gold-400">
              Concierge &amp; Location
            </h4>
            <div className="space-y-2.5 text-xs text-ivory-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                <span>100 Paramount Boulevard, Manhattan, NY 10019</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-gold-500 shrink-0" />
                <span>+1 (555) 019-8800 (24/7 Front Desk)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-gold-500 shrink-0" />
                <span>reservations@grandparamount.com</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-gold-500 shrink-0" />
                <span>Check-in: 3:00 PM • Check-out: 11:00 AM</span>
              </div>
            </div>
          </div>

          {/* Newsletter & Club Paramount */}
          <div className="space-y-3">
            <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-gold-400">
              The Paramount Gazette
            </h4>
            <p className="text-xs text-ivory-400 leading-relaxed font-light">
              Receive private invitations to seasonal culinary galas, vintage wine cellar tastings, and exclusive penthouse privileges.
            </p>
            {isSubscribed ? (
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Welcome to Club Paramount. A personal confirmation has been dispatched.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    placeholder="Enter your email address..."
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded bg-navy-900 border border-navy-700 text-ivory-100 placeholder-ivory-500 focus:outline-none focus:border-gold-500"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-semibold px-3 shrink-0"
                  >
                    Join
                  </Button>
                </div>
                <span className="text-[10px] text-ivory-500 block">
                  Strictly confidential. No promotional spam.
                </span>
              </form>
            )}
          </div>
        </div>

        {/* Demo Telemetry & System Shortcuts Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ivory-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-ivory-300">
              <ShieldCheck className="w-4 h-4 text-gold-500" />
              <span>Full Demo Platform</span>
            </span>
            <span>•</span>
            <span>Active Persona: <strong className="text-gold-400">{getRoleLabel(currentRole)}</strong></span>
            <span>•</span>
            <Link href="/staff/reception" className="hover:text-gold-400 underline underline-offset-2">
              Staff Portal
            </Link>
            <span>•</span>
            <Link href="/guest/dashboard" className="hover:text-gold-400 underline underline-offset-2">
              Guest Portal
            </Link>
          </div>

          <div className="text-right text-[11px] text-ivory-500">
            © {new Date().getFullYear()} The Grand Paramount Hotel &amp; Suites. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
};
