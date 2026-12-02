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
    id: 'pool',
    title: 'Courtyard Infinity Pool & Sun Deck',
    subtitle: 'Serene Outdoor Swimming Pool Surrounded by Lush Gardens',
    description:
      'Unwind beside our calm courtyard pool with shaded cabanas, teak loungers, and attentive poolside beverage service from morning until dusk.',
    image: '/images/hero-hotel.jpg',
    highlights: ['Shaded Private Cabanas', 'Poolside Refreshment Service', 'Fresh Cotton Towels'],
    hours: '6:30 AM – 9:30 PM Daily',
    location: 'Central Courtyard Terrace',
  },
  {
    id: 'lounge',
    title: 'The Paramount Lounge & Bar',
    subtitle: 'Intimate Evening Cocktails, Artisanal Mocktails & Small Plates',
    description:
      'A warm, low-lit sanctuary for unhurried conversation, signature botanical cocktails, curated spirits, and late-evening plates.',
    image: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80',
    highlights: ['Craft Cocktails & Mocktails', 'Quiet Booth & Terrace Seating', 'Direct Room Charge Billing'],
    hours: '12:00 PM – 1:00 AM Daily',
    location: 'Ground Wing Lounge',
  },
  {
    id: 'dining',
    title: 'The Paramount Restaurant & In-Room Dining',
    subtitle: 'Contemporary Nigerian & Continental Cuisine Prepared Fresh to Order',
    description:
      'From morning breakfast spreads to candlelit dinners, enjoy seasonal West African and international dishes in our dining room or delivered directly to your room.',
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    highlights: ['Nigerian & Continental Signatures', '30-Minute In-Room Delivery', 'Digital Portal Ordering'],
    hours: '6:30 AM – 11:00 PM Daily',
    location: 'Main Dining Room & All 17 Units',
  },
  {
    id: 'gym',
    title: 'Private Fitness Studio & Gym',
    subtitle: 'Modern Cardio, Free Weights & Recovery Space for Residents',
    description:
      'Stay consistent with your wellness routine in our air-conditioned fitness studio equipped with treadmills, rowers, strength racks, and chilled towels.',
    image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80',
    highlights: ['Cardio & Strength Equipment', 'Chilled Towels & Hydration Bar', 'Resident Keycard Access'],
    hours: '5:30 AM – 10:30 PM Daily',
    location: 'Garden Wing, Ground Floor',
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
          Experience Calm Hospitality in Oyo State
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
