'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, MapPin, Clock, ShieldCheck, Sparkles, BedDouble, Waves, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function AboutPage() {
  return (
    <div className="flex-1 bg-[#FAF8F5] text-charcoal-900">
      {/* Hero / Story Header */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gold-100/80 text-gold-800 border border-gold-300 text-[11px] font-semibold uppercase tracking-[0.18em]">
              <Sparkles className="w-3.5 h-3.5 text-gold-600" />
              Our Story · Ibadan, Oyo State
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold text-charcoal-900 tracking-tight leading-[1.1]">
              Quiet Hospitality in the Heart of Bodija
            </h1>
            <p className="text-sm sm:text-base text-charcoal-600 font-light leading-relaxed">
              Paramount Place was created for travelers who value calm architecture, attentive service, and unhurried rest. With 14 thoughtfully proportioned rooms (Rooms 101–204) and 3 private apartments, every stay feels personal rather than crowded.
            </p>
            <p className="text-sm sm:text-base text-charcoal-600 font-light leading-relaxed">
              From morning laps in our courtyard pool to flame-grilled Suya and fresh cocktails in the evening lounge, everything at Paramount Place is connected through a single, transparent stay account.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/booking">
                <Button variant="primary" size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Reserve Your Stay
                </Button>
              </Link>
              <Link href="/rooms">
                <Button variant="outline" size="lg">
                  Explore 17 Units
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-ivory-300 shadow-luxury-lg">
              <Image
                src="/images/hero-hotel.jpg"
                alt="Paramount Place Courtyard Pool in Ibadan, Oyo State"
                fill
                sizes="(max-width: 1024px) 100vw, 600px"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white border-y border-ivory-300">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12 space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              What Defines Us
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
              Built Around Your Comfort
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-7 rounded-2xl bg-[#FAF8F5] border border-ivory-300 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center">
                <BedDouble className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-charcoal-900">14 Rooms &amp; 3 Apartments</h3>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                Standard Deluxe, Executive Suites, Grand Luxury Suites, and self-contained Private Apartments — all designed with natural timber and warm ivory finishes.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-[#FAF8F5] border border-ivory-300 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-charcoal-900">Restaurant &amp; Lounge</h3>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                Enjoy our Paramount Special grill — Suya, Asun, Grilled Fish, and Shawarma — alongside continental dishes and evening lounge cocktails.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-[#FAF8F5] border border-ivory-300 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-navy-950 text-gold-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-charcoal-900">24-Hour Service &amp; Digital Passkey</h3>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                Round-the-clock front desk reception, courtyard pool, private fitness studio, and a unique 6-character guest passkey for effortless stay management.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Location Strip */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="rounded-2xl bg-navy-950 text-ivory-100 p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-gold-500/30">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2 text-xs text-gold-400 font-semibold uppercase tracking-wider">
              <MapPin className="w-4 h-4" />
              <span>14 Paramount Way, Bodija, Ibadan, Oyo State</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Plan Your Visit to Paramount Place
            </h2>
            <p className="text-xs sm:text-sm text-ivory-200 font-light flex items-center gap-2">
              <Clock className="w-4 h-4 text-gold-400 shrink-0" />
              <span>Check-in from 2:00 PM &bull; Check-out until 12:00 PM &bull; 24-Hour Reception</span>
            </p>
          </div>

          <Link
            href="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-bold uppercase tracking-wider transition-all shrink-0"
          >
            <span>Contact Concierge</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
