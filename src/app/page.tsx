'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { LazyNextImage } from '@/components/ui/LazyImage';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { PublicNav } from '@/components/layout/PublicNav';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ExpandingHero } from '@/components/home/ExpandingHero';
import { FeaturedRoomsCarousel } from '@/components/home/FeaturedRoomsCarousel';

const LodgerFeaturesSection = dynamic(
  () => import('@/components/home/LodgerFeaturesSection').then((m) => m.LodgerFeaturesSection),
  { ssr: true }
);
const PricingSection = dynamic(
  () => import('@/components/home/PricingSection').then((m) => m.PricingSection),
  { ssr: true }
);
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
import { getTodayDateString, getTomorrowDateString, getNextDayDateString } from '@/lib/dateUtils';

const HOTEL_SPACES = [
  {
    id: 'pool',
    icon: Waves,
    title: 'Courtyard Pool',
    hours: '24 Hours',
    description:
      'A calm outdoor swimming pool framed by shaded loungers and poolside refreshment service.',
    image: '/IMG_08231.webp',
    href: '/amenities',
  },
  {
    id: 'restaurant',
    icon: UtensilsCrossed,
    title: 'The Restaurant',
    hours: '24 Hours',
    description:
      'Freshly prepared Nigerian and continental dishes served in our dining room or delivered to your suite.',
    image:
      '/IMG_1140.jpg',
    href: '/dining',
  },
  {
    id: 'lounge',
    icon: Wine,
    title: 'The Lounge',
    hours: '24 Hours',
    description:
      'An unhurried evening sanctuary for botanical cocktails, fine spirits, and curated small plates.',
    image:
      '/IMG_0789.JPG',
    href: '/dining',
  },
  {
    id: 'gym',
    icon: Sparkles,
    title: 'Fitness Studio',
    hours: '',
    description:
      'Private air-conditioned gym with cardio machines, free weights, and chilled recovery towels.',
    image:
      'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',
    href: '/amenities',
  },
];

export default function HomePage() {
  const router = useRouter();
  const [searchCheckIn, setSearchCheckIn] = useState(getTodayDateString());
  const [searchCheckOut, setSearchCheckOut] = useState(getTomorrowDateString());
  const [searchGuests, setSearchGuests] = useState('2');

  useEffect(() => {
    const today = getTodayDateString();
    const tomorrow = getTomorrowDateString();
    setSearchCheckIn((prev) => {
      if (!prev || prev < today) {
        setSearchCheckOut(tomorrow);
        return today;
      }
      return prev;
    });
  }, []);

  const handleAvailabilitySearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(
      `/booking?checkIn=${encodeURIComponent(searchCheckIn)}&checkOut=${encodeURIComponent(
        searchCheckOut
      )}&guests=${encodeURIComponent(searchGuests)}`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FDF8E7] text-charcoal-800">
      <PublicNav />

      {/* 1. Scroll-Driven Curtain-Opening Hero */}
      <ExpandingHero />

      {/* 2. Calm Availability Search Bar */}
      <section className="relative z-20 -mt-10 px-4 sm:px-6 lg:px-8 pb-16">
        <div className="max-w-5xl mx-auto bg-[#FBF5DF] rounded-2xl border border-[#E5D8B0] shadow-luxury-lg p-6 sm:p-8">
          <form
            onSubmit={handleAvailabilitySearch}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-end"
          >
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#334155]">
                <Calendar className="w-3.5 h-3.5 text-gold-600" />
                Check-In
              </label>
              <input
                type="date"
                value={searchCheckIn}
                min={getTodayDateString()}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchCheckIn(val);
                  const nextDay = getNextDayDateString(val);
                  if (nextDay) setSearchCheckOut(nextDay);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-ivory-400 bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#334155]">
                <Calendar className="w-3.5 h-3.5 text-gold-600" />
                Check-Out
              </label>
              <input
                type="date"
                value={searchCheckOut}
                min={getNextDayDateString(searchCheckIn) || searchCheckIn}
                onChange={(e) => setSearchCheckOut(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-ivory-400 bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#334155]">
                <Users className="w-3.5 h-3.5 text-gold-600" />
                Guests
              </label>
              <select
                value={searchGuests}
                onChange={(e) => setSearchGuests(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-ivory-400 bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-400"
              >
                <option value="1">1 Guest</option>
                <option value="2">2 Guests</option>
                <option value="3">3 Guests</option>
                <option value="4">4 Guests</option>
              </select>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              leftIcon={<Search className="w-4 h-4" />}
              className="w-full bg-[#1E293B] hover:bg-[#293548] text-[#F7F4EE] font-semibold py-3 rounded-lg"
            >
              Check Availability
            </Button>
          </form>
        </div>
      </section>

      {/* 3. Infinite Scrolling 6-Card Half-Image Showcase */}
      <FeaturedRoomsCarousel />

      {/* 3.25. Features for Lodgers */}
      <LodgerFeaturesSection />

      {/* 3.5. Why Paramount Section — Asymmetric Bento Grid */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FDF8E7] border-b border-[#E5D8B0]">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14 space-y-2">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              The Paramount Standard
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">
              Why Paramount Place
            </h2>
            <p className="text-sm sm:text-base text-[#334155] font-light leading-relaxed">
              Thoughtful hospitality in Akobo, Ibadan — one of the calmest luxury hotels in Elewuro, Akobo, built around serene spaces, transparent billing, and attentive service.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {[
              {
                num: '01',
                title: 'Intimate Scale',
                desc: 'Curated rooms and suites — quiet, uncrowded, and personally attended.',
                span: 'lg:col-span-7',
                dark: false,
              },
              {
                num: '02',
                title: 'Seamless Stay Access',
                desc: 'A single consolidated stay account with a unique 6-character passkey for dining, lounge, and checkout.',
                span: 'lg:col-span-5',
                dark: false,
              },
              {
                num: '03',
                title: 'Paramount Special Kitchen',
                desc: 'Freshly prepared Nigerian classics — Suya, Asun, Grilled Fish, and BBQ — alongside continental favorites.',
                span: 'lg:col-span-7',
                dark: true,
              },
              {
                num: '04',
                title: 'Unhurried Grounds',
                desc: 'Courtyard swimming pool, evening lounge, and private fitness studio in a serene Akobo address.',
                span: 'lg:col-span-5',
                dark: false,
              },
            ].map((item) => (
              <div
                key={item.num}
                className={`${item.span} group relative overflow-hidden p-8 sm:p-10 rounded-lg border transition-all duration-300 hover:-translate-y-1 ${item.dark
                  ? 'bg-[#1E293B] border-[#1E293B] text-[#FDF8E7] hover:border-[#E5C158]'
                  : 'bg-[#FBF5DF] border-[#E5D8B0] text-[#1E293B] hover:border-[#8E7322]'
                  }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none select-none absolute top-4 right-6 font-serif text-6xl sm:text-7xl font-bold leading-none ${item.dark ? 'text-[#FDF8E7]/10' : 'text-[#1E293B]/10'
                    }`}
                >
                  {item.num}
                </span>

                <div className="relative z-10 flex flex-col justify-between h-full space-y-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold uppercase tracking-[0.2em] ${item.dark ? 'text-[#E5C158]' : 'text-gold-700'
                        }`}
                    >
                      {item.num}
                    </span>
                    <ArrowRight
                      className={`w-4 h-4 opacity-0 -translate-x-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0 ${item.dark ? 'text-[#E5C158]' : 'text-[#1E293B]'
                        }`}
                    />
                  </div>

                  <div className="space-y-2 max-w-xl">
                    <h3
                      className={`text-xl sm:text-2xl font-bold tracking-tight ${item.dark ? 'text-[#FDF8E7]' : 'text-[#1E293B]'
                        }`}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={`text-sm leading-relaxed font-light ${item.dark ? 'text-[#FDF8E7]/85' : 'text-[#334155]'
                        }`}
                    >
                      {item.desc}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Calm Amenities & Spaces (Pool, Restaurant, Lounge, Gym) */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FBF5DF] border-b border-[#E5D8B0]">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14 space-y-2">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              Curated Hotel Spaces
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">
              Pool, Lounge, Dining &amp; Fitness
            </h2>
            <p className="text-sm sm:text-base text-[#334155] font-light leading-relaxed">
              Every facility at Paramount Place is designed for quiet comfort — with direct room-charge convenience through your stay account.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {HOTEL_SPACES.map((space) => {
              const Icon = space.icon;
              return (
                <Link
                  key={space.id}
                  href={space.href}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5D8B0] hover:border-[#D4AF37] bg-white shadow-sm hover:shadow-md transition-all duration-300"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FBF5DF]">
                    <LazyNextImage
                      src={space.image}
                      alt={space.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] text-[#8E7322] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1E293B] truncate">
                            {space.title}
                          </h3>
                        </div>
                        {space.hours && (
                          <span className="text-[11px] font-mono font-medium text-[#475569] bg-[#FBF5DF] border border-[#E5D8B0] px-2.5 py-0.5 rounded-full shrink-0">
                            {space.hours}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                        {space.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E7322] group-hover:text-[#1E293B] transition-colors pt-1">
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
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FDF8E7]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              Akobo · Ibadan · Oyo State
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight leading-tight">
              A Premier Hotel in Akobo, Ibadan
            </h2>
            <p className="text-sm sm:text-base text-[#334155] font-light leading-relaxed">
              Located in Elewuro, Akobo, Ibadan, Paramount Place stands out among hotels in Akobo with well-proportioned rooms and suites, a serene courtyard swimming pool, restaurant, lounge, and 24/7 uninterrupted power.
            </p>

            <div className="border-y border-[#E5D8B0] divide-y divide-[#E5D8B0] pt-1">
              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E293B]">
                  <MapPin className="w-4 h-4 text-gold-600 shrink-0" />
                  <span>Address</span>
                </div>
                <p className="text-sm text-[#334155]">
                  Elewuro, Akobo, Ibadan, Oyo State, Nigeria
                </p>
              </div>
              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E293B]">
                  <Clock className="w-4 h-4 text-gold-600 shrink-0" />
                  <span>Check-In &amp; Reception</span>
                </div>
                <p className="text-sm text-[#334155]">
                  24-Hour Front Desk · Check-in 12:00 PM · Check-out 12:00 PM
                </p>
              </div>
              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E293B]">
                  <Phone className="w-4 h-4 text-gold-600 shrink-0" />
                  <span>Reservations Desk</span>
                </div>
                <a href="tel:07078819420" className="text-sm text-[#334155] hover:text-[#8E7322] transition-colors">
                  07078819420
                </a>
              </div>
              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E293B]">
                  <Mail className="w-4 h-4 text-gold-600 shrink-0" />
                  <span>Concierge Email</span>
                </div>
                <a href="mailto:Paramountplace664@gmail.com" className="text-sm text-[#334155] hover:text-[#8E7322] transition-colors">
                  Paramountplace664@gmail.com
                </a>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/booking">
                <Button variant="primary" size="lg" className="bg-[#1E293B] hover:bg-navy-900 text-ivory-50">
                  Reserve a Room or Suite
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#E5D8B0] shadow-luxury-lg">
              <LazyNextImage
                src="/hotel-night-phone-1080x1440.webp"
                alt="Paramount Place — Luxury Hotel and Courtyard Pool in Elewuro, Akobo, Ibadan"
                fill
                sizes="(max-width: 1024px) 100vw, 600px"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <PricingSection />

      {/* 6. Local FAQ — Staying at Paramount Place in Akobo, Ibadan */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#FBF5DF] border-t border-[#E5D8B0]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
              Guest Information · Akobo, Ibadan
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {[
              {
                q: 'Where is Paramount Place Hotel located in Akobo, Ibadan?',
                a: 'Paramount Place Hotel & Suites is located in Elewuro, Akobo, Ibadan, Oyo State, Nigeria — easily accessible from Akobo main road and surrounding Ibadan districts.',
              },
              {
                q: 'How much are hotel rooms at Paramount Place in Akobo?',
                a: 'Direct online rates start from ₦40,500 per night for Classic Rooms, ₦49,500 for Deluxe Rooms, ₦58,500 for the Executive Suite, and ₦63,000 for Balcony Suites (up to 2 guests for Classic & Deluxe rooms, and up to 4 guests for Executive & Balcony Suites).',
              },
              {
                q: 'What amenities are included when staying at Paramount Place Akobo?',
                a: 'Every room stay includes complimentary breakfast, free swimming pool access, free Wi-Fi, free streaming platforms, resident gym access, complimentary laundry, and 24/7 power supply.',
              },
              {
                q: 'What are check-in and check-out times, and how do I book a room?',
                a: 'Check-in starts from 12:00 PM and check-out is by 12:00 PM with a 24-hour front desk. You can book directly online on our website or call 07078819420.',
              },
            ].map((faq) => (
              <div
                key={faq.q}
                className="p-5 sm:p-6 rounded-2xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-2"
              >
                <h3 className="text-sm sm:text-base font-bold text-[#1E293B] leading-snug">
                  {faq.q}
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed font-light">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
