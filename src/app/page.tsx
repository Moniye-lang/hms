'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { PublicNav } from '@/components/layout/PublicNav';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ExpandingHero } from '@/components/home/ExpandingHero';
import { FeaturedRoomsCarousel } from '@/components/home/FeaturedRoomsCarousel';
import { Button } from '@/components/ui/Button';
import {
  Calendar,
  Users,
  Search,
  ArrowRight,
  MapPin,
  Phone,
  Mail,
  Clock,
  Waves,
  Wine,
  UtensilsCrossed,
  Sparkles,
} from 'lucide-react';
import { getTodayDateString, getTomorrowDateString } from '@/lib/dateUtils';

const HOTEL_SPACES = [
  {
    id: 'pool',
    icon: Waves,
    title: 'Courtyard Pool',
    hours: '6:30 AM – 9:30 PM',
    description:
      'A calm outdoor swimming pool framed by shaded loungers and poolside refreshment service.',
    image: '/images/hero-hotel.jpg',
    href: '/amenities',
  },
  {
    id: 'restaurant',
    icon: UtensilsCrossed,
    title: 'The Restaurant',
    hours: '6:30 AM – 11:00 PM',
    description:
      'Freshly prepared Nigerian and continental dishes served in our dining room or delivered to your suite.',
    image:
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    href: '/dining',
  },
  {
    id: 'lounge',
    icon: Wine,
    title: 'The Lounge',
    hours: '12:00 PM – 1:00 AM',
    description:
      'An unhurried evening sanctuary for botanical cocktails, fine spirits, and curated small plates.',
    image:
      'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80',
    href: '/dining',
  },
  {
    id: 'gym',
    icon: Sparkles,
    title: 'Fitness Studio',
    hours: '5:30 AM – 10:30 PM',
    description:
      'Private air-conditioned gym with cardio machines, free weights, and chilled recovery towels.',
    image:
      'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80',
    href: '/amenities',
  },
];

export default function HomePage() {
  const router = useRouter();
  const [searchCheckIn, setSearchCheckIn] = useState(getTodayDateString());
  const [searchCheckOut, setSearchCheckOut] = useState(getTomorrowDateString());
  const [searchGuests, setSearchGuests] = useState('2');

  const handleAvailabilitySearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(
      `/booking?checkIn=${encodeURIComponent(searchCheckIn)}&checkOut=${encodeURIComponent(
        searchCheckOut
      )}&guests=${encodeURIComponent(searchGuests)}`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-charcoal-900">
      <PublicNav />

      {/* 1. Scroll-Driven Curtain-Opening Hero */}
      <ExpandingHero />

      {/* 2. Calm Availability Search Bar */}
      <section className="relative z-20 -mt-10 px-4 sm:px-6 lg:px-8 pb-16">
        <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-ivory-300 shadow-luxury-lg p-6 sm:p-8">
          <form
            onSubmit={handleAvailabilitySearch}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-end"
          >
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal-600">
                <Calendar className="w-3.5 h-3.5 text-gold-600" />
                Check-In
              </label>
              <input
                type="date"
                value={searchCheckIn}
                min={getTodayDateString()}
                onChange={(e) => setSearchCheckIn(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-ivory-400 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal-600">
                <Calendar className="w-3.5 h-3.5 text-gold-600" />
                Check-Out
              </label>
              <input
                type="date"
                value={searchCheckOut}
                min={searchCheckIn}
                onChange={(e) => setSearchCheckOut(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-ivory-400 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal-600">
                <Users className="w-3.5 h-3.5 text-gold-600" />
                Guests
              </label>
              <select
                value={searchGuests}
                onChange={(e) => setSearchGuests(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-ivory-400 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-400"
              >
                <option value="1">1 Guest</option>
                <option value="2">2 Guests</option>
                <option value="3">3 Guests</option>
                <option value="4">4 Guests</option>
                <option value="5">5+ Guests (Apartment)</option>
              </select>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              leftIcon={<Search className="w-4 h-4" />}
              className="w-full bg-navy-950 hover:bg-navy-900 text-ivory-50 font-semibold py-3 rounded-lg"
            >
              Check Availability
            </Button>
          </form>
        </div>
      </section>

      {/* 3. Infinite Scrolling 6-Card Half-Image Showcase */}
      <FeaturedRoomsCarousel />

      {/* 3.5. Why Paramount Section */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FAF8F5] border-b border-ivory-300">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14 space-y-2">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              The Paramount Standard
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
              Why Paramount Place
            </h2>
            <p className="text-sm sm:text-base text-charcoal-600 font-light leading-relaxed">
              Thoughtful hospitality in Ibadan — built around calm spaces, transparent billing, and attentive service.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01',
                title: 'Intimate Scale',
                desc: '14 curated rooms (101–204) and 3 private apartments — quiet, uncrowded, and personally attended.',
              },
              {
                num: '02',
                title: 'Seamless Stay Access',
                desc: 'A single consolidated stay account with a unique 6-character passkey for dining, lounge, and checkout.',
              },
              {
                num: '03',
                title: 'Paramount Special Kitchen',
                desc: 'Freshly prepared Nigerian classics — Suya, Asun, Grilled Fish, and BBQ — alongside continental favorites.',
              },
              {
                num: '04',
                title: 'Unhurried Grounds',
                desc: 'Courtyard swimming pool, evening lounge, and private fitness studio in a serene Bodija address.',
              },
            ].map((item) => (
              <div
                key={item.num}
                className="p-6 sm:p-7 rounded-2xl bg-white border border-ivory-300 shadow-luxury-sm hover:shadow-luxury transition-all space-y-3"
              >
                <span className="inline-block text-xs font-bold text-gold-700 tracking-widest">
                  {item.num}
                </span>
                <h3 className="text-lg font-bold text-charcoal-900">{item.title}</h3>
                <p className="text-xs sm:text-[13px] text-charcoal-600 leading-relaxed font-light">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Calm Amenities & Spaces (Pool, Restaurant, Lounge, Gym) */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white border-b border-ivory-300">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14 space-y-2">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              Curated Hotel Spaces
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
              Pool, Lounge, Dining &amp; Fitness
            </h2>
            <p className="text-sm sm:text-base text-charcoal-600 font-light leading-relaxed">
              Every facility at Paramount Place is designed for quiet comfort — with direct room-charge convenience through your stay account.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {HOTEL_SPACES.map((space) => {
              const Icon = space.icon;
              return (
                <Link
                  key={space.id}
                  href={space.href}
                  className="group flex flex-col sm:flex-row overflow-hidden rounded-2xl border border-ivory-300 bg-[#FAF8F5] hover:shadow-luxury-lg transition-all duration-300"
                >
                  <div className="w-full sm:w-1/2 h-52 sm:h-auto relative overflow-hidden bg-ivory-200 flex-shrink-0">
                    <Image
                      src={space.image}
                      alt={space.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="w-full sm:w-1/2 p-6 sm:p-7 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="w-9 h-9 rounded-lg bg-ivory-200 text-gold-700 flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-mono text-charcoal-500">
                          {space.hours}
                        </span>
                      </div>
                      <h3 className="font-serif text-xl font-bold text-charcoal-900">
                        {space.title}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-charcoal-600 leading-relaxed">
                        {space.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-950 group-hover:text-gold-700 transition-colors">
                      <span>Explore</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Location & Quiet Invitation — Oyo State, Nigeria */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FAF8F5]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              Ibadan · Oyo State
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight leading-tight">
              A Calm Address in Oyo State
            </h2>
            <p className="text-sm sm:text-base text-charcoal-600 font-light leading-relaxed">
              Newly opened in Bodija, Ibadan, Paramount Place brings together 14 well-proportioned rooms (Rooms 101 to 204) and 3 private apartments around a serene courtyard pool.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-white border border-ivory-300 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-charcoal-900">
                  <MapPin className="w-4 h-4 text-gold-600" />
                  <span>Address</span>
                </div>
                <p className="text-xs text-charcoal-600 leading-relaxed">
                  14 Paramount Way, Bodija, Ibadan, Oyo State, Nigeria
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white border border-ivory-300 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-charcoal-900">
                  <Clock className="w-4 h-4 text-gold-600" />
                  <span>Check-In &amp; Reception</span>
                </div>
                <p className="text-xs text-charcoal-600 leading-relaxed">
                  24-Hour Front Desk · Check-in 2:00 PM · Check-out 12:00 PM
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white border border-ivory-300 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-charcoal-900">
                  <Phone className="w-4 h-4 text-gold-600" />
                  <span>Reservations Desk</span>
                </div>
                <p className="text-xs text-charcoal-600">+234 809 000 1400</p>
              </div>
              <div className="p-4 rounded-xl bg-white border border-ivory-300 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-charcoal-900">
                  <Mail className="w-4 h-4 text-gold-600" />
                  <span>Concierge Email</span>
                </div>
                <p className="text-xs text-charcoal-600">concierge@paramountplace.ng</p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/booking">
                <Button variant="primary" size="lg" className="bg-navy-950 hover:bg-navy-900 text-ivory-50">
                  Reserve a Room or Apartment
                </Button>
              </Link>
              <Link href="/guest/dashboard">
                <Button variant="outline" size="lg">
                  Open Guest Portal
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-ivory-300 shadow-luxury-lg">
              <Image
                src="/images/hero-hotel.jpg"
                alt="Paramount Place Courtyard Pool, Oyo State"
                fill
                sizes="(max-width: 1024px) 100vw, 600px"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
