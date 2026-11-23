'use client';

import React from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Car,
  Waves,
  Compass,
  Briefcase,
  Sparkles,
  Wifi,
  Clock,
  UtensilsCrossed,
  ShieldCheck,
  ArrowRight,
  CheckCircle,
} from 'lucide-react';

interface AmenityDetail {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  highlights: string[];
  hours: string;
  location: string;
}

const LUXURY_AMENITIES: AmenityDetail[] = [
  {
    id: 'valet',
    title: 'White-Glove Subterranean Valet & EV Fleet',
    subtitle: 'Secure Climate-Controlled Parking with High-Power Superchargers',
    description:
      'Our dedicated white-glove valet attendants safeguard your automobile in our monitored subterranean garage. Complete with Tesla High-Power Wall Connectors and universal DC Fast Chargers.',
    image: '/images/amenities/valet.svg',
    highlights: ['24/7 Monitored Private Access', 'Complimentary Electric Vehicle Charging', 'Chauffeured Curbside Delivery'],
    hours: '24 Hours Daily',
    location: 'Porte-Cochère & Level B1',
  },
  {
    id: 'pool',
    title: 'Rooftop Heated Mineral Infinity Pool',
    subtitle: 'Year-Round Heated Waters Overlooking Central Park & Midtown',
    description:
      'Perched atop our 32nd-floor observation tier, our mineral water infinity pool offers therapeutic hydro-jets, heated marble loungers, private cabanas, and towel concierges.',
    image: '/images/amenities/pool.svg',
    highlights: ['Heated to 86°F Year-Round', 'Private Cabana Reservations', 'Complimentary Citrus Infusions & Towels'],
    hours: '6:00 AM – 10:00 PM Daily',
    location: '32nd Floor Rooftop Terrace',
  },
  {
    id: 'concierge',
    title: 'Les Clefs d’Or International Concierge Desk',
    subtitle: 'Golden Keys Distinction for Bespoke Itinerary & Access Curation',
    description:
      'Our veteran Clefs d’Or members command unfettered access to impossible reservations: sold-out Broadway orchestra tickets, private helicopter airport transfers, and museum viewings.',
    image: '/images/amenities/concierge.svg',
    highlights: ['Priority Tables at 3-Star Michelin Venues', 'Private Jet & Yacht Charters', 'Personal Shopper Curations'],
    hours: '24 Hours Daily',
    location: 'Grand Lobby East Foyer',
  },
  {
    id: 'club',
    title: 'The Paramount Executive Club Lounge',
    subtitle: 'An Exclusive Salon for Suites & Penthouse Guests',
    description:
      'Featuring soaring double-height mahogany library walls, our private Club Lounge serves curated culinary presentations throughout the day, including afternoon tea and evening champagne.',
    image: '/images/amenities/executive-lounge.svg',
    highlights: ['Breakfast, Afternoon Tea & Aperitivo', 'Private 12-Seat Boardroom with AV', 'Dedicated Club Host & Butler'],
    hours: '6:30 AM – 11:00 PM Daily',
    location: '18th Floor Mezzanine',
  },
  {
    id: 'dining',
    title: '24/7 In-Suite Fine Dining & Sommelier Delivery',
    subtitle: 'Michelin-Inspired Gastronomy Delivered Directly to Your Salon',
    description:
      'Order from our complete dining and lounge menus directly via the Mobile Guest Portal. Courses are delivered on fine bone china with warm linen service and tableside sommelier pourings.',
    image: '/images/restaurant/restaurant-main.svg',
    highlights: ['White Linen Tableside Setup', 'Express 30-Minute Guarantee', 'Mobile Portal Digital Ordering'],
    hours: '24 Hours Daily',
    location: 'All 24 Suites',
  },
  {
    id: 'wifi',
    title: 'Gigabit Fiber Internet & Digital Ecosystem',
    subtitle: 'Encrypted High-Bandwidth Connectivity for Modern Sovereign Travellers',
    description:
      'Symmetric 1 Gbps fiber optic Wi-Fi covers every inch of the hotel. Paired with our 6-character alternating passkey guest portal, controlling room service and accounts is instantaneous.',
    image: '/images/hero-hotel.svg',
    highlights: ['Symmetric 1 Gbps Fiber', 'WPA3 Enterprise Encryption', 'Personal In-Room Apple TV / AirPlay'],
    hours: 'Continuous',
    location: 'Hotel-Wide',
  },
];

export default function AmenitiesPage() {
  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="mb-14 text-center max-w-3xl mx-auto">
        <Badge variant="gold" size="md" className="mb-3">
          <Sparkles className="w-3.5 h-3.5 mr-1 text-gold-600" />
          The Paramount Standard
        </Badge>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-charcoal-900 tracking-tight">
          Curated Amenities &amp; Privileges
        </h1>
        <p className="mt-3 text-sm text-charcoal-600 leading-relaxed font-light">
          Designed to cater to heads of state, discerning travelers, and connoisseurs of timeless hospitality. Every convenience is orchestrated with discrete precision.
        </p>
      </div>

      {/* Amenities Showcase List */}
      <div className="space-y-12">
        {LUXURY_AMENITIES.map((amenity, index) => {
          const isEven = index % 2 === 0;

          return (
            <div
              key={amenity.id}
              className="bg-white rounded-3xl overflow-hidden border border-ivory-300 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-0"
            >
              {/* Image side */}
              <div
                className={`lg:col-span-5 relative aspect-[16/10] lg:aspect-auto bg-navy-950 overflow-hidden ${
                  isEven ? 'lg:order-1' : 'lg:order-2'
                }`}
              >
                <img
                  src={amenity.image}
                  alt={amenity.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-ivory-100 flex items-center justify-between text-xs">
                  <span className="font-semibold text-gold-400">{amenity.location}</span>
                  <span className="bg-navy-900/80 px-2.5 py-1 rounded-md text-[11px] border border-white/10">
                    {amenity.hours}
                  </span>
                </div>
              </div>

              {/* Text side */}
              <div
                className={`lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between space-y-6 ${
                  isEven ? 'lg:order-2' : 'lg:order-1'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-gold-700 uppercase tracking-widest">
                      Signature Privilege
                    </span>
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal-900 mt-1">
                      {amenity.title}
                    </h2>
                    <p className="text-xs font-semibold text-gold-800 mt-0.5">
                      {amenity.subtitle}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                    {amenity.description}
                  </p>

                  <div className="pt-2 border-t border-ivory-200">
                    <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-800 mb-2">
                      Key Distinctions
                    </p>
                    <ul className="space-y-1.5 text-xs text-charcoal-700">
                      {amenity.highlights.map((h, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <CheckCircle className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-4 text-xs">
                  <Link href="/booking">
                    <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                      Reserve a Suite with Amenities Included
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom CTA Banner */}
      <div className="mt-16 bg-navy-950 rounded-3xl p-8 sm:p-12 text-center text-ivory-100 border border-gold-500/30 space-y-4">
        <h3 className="font-serif text-2xl sm:text-3xl font-bold text-white">
          Experience Unmatched Manhattan Sovereignty
        </h3>
        <p className="text-xs sm:text-sm text-ivory-300 max-w-xl mx-auto font-light leading-relaxed">
          All 24 suites enjoy full complimentary access to our rooftop mineral pool, Club Lounge privileges, and dedicated Clefs d’Or concierge guidance.
        </p>
        <div className="pt-2">
          <Link href="/booking">
            <Button variant="primary" size="lg" className="bg-gold-500 hover:bg-gold-400 text-charcoal-950 font-bold px-8">
              Explore 8-Step Reservation Flow
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
