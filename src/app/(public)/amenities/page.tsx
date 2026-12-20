'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';

type FilterTab = 'All Spaces' | 'Pool & Fitness' | 'Dining & Lounge';

const FILTER_TABS: FilterTab[] = ['All Spaces', 'Pool & Fitness', 'Dining & Lounge'];

const EASE = [0.22, 1, 0.36, 1] as const;

const AMENITY_CARDS = [
  {
    id: 'pool',
    filterGroup: 'Pool & Fitness' as const,
    eyebrow: 'COURTYARD & TERRACE',
    title: 'The Courtyard Pool & Sun Deck',
    description:
      'Set at the quiet center of our Elewuro, Akobo, Ibadan grounds, the courtyard pool offers shaded teak loungers and unhurried poolside refreshment from morning through dusk.',
    metaLeftLabel: 'Daily Hours',
    metaLeftValue: '24 Hours',
    metaRightLabel: 'Guest Privilege',
    metaRightValue: 'Complimentary Towel Service',
    ctaLabel: 'Reserve a Suite',
    href: '/booking',
    image: '/IMG_0743.JPG',
  },
  {
    id: 'dining',
    filterGroup: 'Dining & Lounge' as const,
    eyebrow: 'THE RESTAURANT',
    title: 'Seasonal Nigerian & Continental Dining',
    description:
      'Enjoy freshly prepared Nigerian classics — including our Paramount Special Suya and grilled fish — alongside continental breakfast and all-day in-room dining.',
    metaLeftLabel: 'Daily Hours',
    metaLeftValue: '24 Hours',
    metaRightLabel: 'In-Room Dining',
    metaRightValue: 'Available to All Rooms',
    ctaLabel: 'Explore Dining & Menu',
    href: '/dining',
    image: '/IMG_0781.JPG',
  },
  {
    id: 'lounge',
    filterGroup: 'Dining & Lounge' as const,
    eyebrow: 'EVENING LOUNGE',
    title: 'The Paramount Lounge & Grill',
    description:
      'An intimate, warmly lit evening space for handcrafted cocktails, curated spirits, and charcoal-grilled small plates — settled effortlessly on your stay passkey.',
    metaLeftLabel: 'Service Hours',
    metaLeftValue: '24 Hours',
    metaRightLabel: 'Stay Billing',
    metaRightValue: 'Single-Passkey Tab',
    ctaLabel: 'Explore Dining & Menu',
    href: '/dining',
    image: '/IMG_0789.JPG',
  },
  {
    id: 'fitness',
    filterGroup: 'Pool & Fitness' as const,
    eyebrow: 'WELLNESS STUDIO',
    title: 'Private Resident Fitness Studio',
    description:
      'An air-conditioned resident gym reserved exclusively for in-house guests, outfitted with cardiovascular stations, free weights, and fresh towels.',
    metaLeftLabel: 'Access',
    metaLeftValue: 'In-House Guests',
    metaRightLabel: 'Entry',
    metaRightValue: 'Digital Room Passkey',
    ctaLabel: 'Reserve a Suite',
    href: '/booking',
    image:
      'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',

  },
];

export default function AmenitiesPage() {
  const [activeTab, setActiveTab] = useState<FilterTab>('All Spaces');

  const visibleCards =
    activeTab === 'All Spaces'
      ? AMENITY_CARDS
      : AMENITY_CARDS.filter((c) => c.filterGroup === activeTab);

  return (
    <div className="min-h-screen bg-[#FDF8E7] text-[#1E293B]">
      <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        {/* Hero & Segmented Filter Tabs */}
        <div className="mb-12 text-center max-w-3xl mx-auto space-y-3">
          <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
            Curated Amenities &amp; Privileges
          </h1>

          <p className="text-sm sm:text-base text-[#334155] leading-relaxed font-light">
            Every facility at Paramount Place is designed for quiet comfort, unhurried dining, and effortless stay billing.
          </p>

          {/* Segmented Pill Switcher */}
          <div className="pt-3 flex justify-center">
            <div className="inline-flex items-center p-1.5 rounded-full bg-white border border-[#EAE6DF]">
              {FILTER_TABS.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`relative px-5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${isActive ? 'text-[#FDF8E7]' : 'text-[#334155] hover:text-[#1E293B]'
                      }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="amenityFilterPill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-full bg-[#1E293B]"
                      />
                    )}
                    <span className="relative z-10">{tab}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Uniform Alternating Split Cards */}
        <div className="space-y-[24px]">
          {visibleCards.map((card, idx) => {
            const isTextLeft = idx % 2 === 1;
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.65, ease: EASE }}
                className="group grid grid-cols-1 lg:grid-cols-2 rounded-[16px] border border-[#EAE6DF] bg-white overflow-hidden"
              >
                {/* Photo Half (50% flush) */}
                <div
                  className={`relative min-h-[280px] lg:min-h-[380px] overflow-hidden bg-[#FBF5DF] ${isTextLeft ? 'lg:order-2' : 'lg:order-1'
                    }`}
                >
                  <Image
                    src={card.image}
                    alt={card.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 570px"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                  />
                </div>

                {/* Text Half (50% padded 48px) */}
                <div
                  className={`p-8 md:p-[48px] flex flex-col justify-between gap-6 ${isTextLeft ? 'lg:order-1' : 'lg:order-2'
                    }`}
                >
                  <div className="space-y-3">
                    <span className="block text-[11px] uppercase tracking-[0.12em] font-semibold text-[#A17C47]">
                      {card.eyebrow}
                    </span>
                    <h2 className="text-[24px] md:text-[28px] font-bold leading-[1.2] text-[#1E293B]">
                      {card.title}
                    </h2>
                    <p className="text-[15px] leading-[1.65] text-[#475569]">
                      {card.description}
                    </p>
                  </div>

                  <div className="pt-5 border-t border-[#F0EDE6] space-y-5">
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="block text-[#64748B] font-medium">
                          {card.metaLeftLabel}
                        </span>
                        <span className="block font-semibold text-[#1E293B] mt-0.5">
                          {card.metaLeftValue}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#64748B] font-medium">
                          {card.metaRightLabel}
                        </span>
                        <span className="block font-semibold text-[#1E293B] mt-0.5">
                          {card.metaRightValue}
                        </span>
                      </div>
                    </div>

                    <div>
                      <Link
                        href={card.href}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-semibold transition-colors"
                      >
                        <span>{card.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Bottom Navy Banner */}
        <div className="mt-12 rounded-[16px] bg-[#1E293B] text-[#FDF8E7] p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <h2 className="text-2xl md:text-[28px] font-bold tracking-tight text-white">
              Every Stay Includes Full Property Access
            </h2>
            <p className="text-[15px] text-[#FDF8E7]/80">
              Free swimming, complimentary breakfast, free Wi-Fi, resident fitness studio, free streaming platforms (Netflix, Prime &amp; more), and complimentary free laundry come standard with every stay.
            </p>
          </div>
          <Link
            href="/rooms"
            className="shrink-0 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <span>Explore Rooms &amp; Rates</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

