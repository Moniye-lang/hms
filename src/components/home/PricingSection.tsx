'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Eye } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { RENTABLE_SPACES } from '@/lib/spacesData';

const RATE_TIERS = [
  {
    name: 'Classic',
    units: 'Classic Rooms',
    originalRate: 45000,
    rate: 40500,
    discountLabel: '10% Off',
    period: 'per night',
    desc: 'Calm limestone tones, comfortable bed, and serene courtyard views for restful stays.',
    features: [
      '24/7 uninterrupted power & free Wi-Fi',
      'Free streaming platforms (Netflix, Prime & more)',
      'Complimentary breakfast & free laundry service',
      'Free swimming & fitness studio access',
    ],
    featured: false,
  },
  {
    name: 'Deluxe',
    units: 'Deluxe Rooms',
    originalRate: 55000,
    rate: 49500,
    discountLabel: '10% Off',
    period: 'per night',
    desc: 'Spacious layout with handcrafted Iroko finishes, smart TV, and dedicated workspace.',
    features: [
      'Everything in Classic',
      'Expanded room space & workstation',
      'Priority poolside dining service',
    ],
    featured: false,
  },
  {
    name: 'Executive Suite',
    units: 'Executive Suites',
    originalRate: 65000,
    rate: 58500,
    discountLabel: '10% Off',
    period: 'per night',
    desc: 'Generous living space with private lounge seating and elevated comfort.',
    features: [
      'Everything in Deluxe',
      'Separate lounge seating & smart OLED TV',
      'Complimentary morning breakfast for two',
    ],
    featured: true,
  },
  {
    name: 'Balcony Suite',
    units: 'Balcony Suites',
    originalRate: 70000,
    rate: 63000,
    discountLabel: '10% Off',
    period: 'per night',
    desc: 'Signature suite with private outdoor balcony and scenic balcony views.',
    features: [
      'Everything in Executive Suite',
      'Private balcony with scenic balcony view & seating',
      'Priority early check-in (subject to availability)',
    ],
    featured: false,
  },
];

export const PricingSection: React.FC = () => {
  return (
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FBF5DF] border-b border-[#E5D8B0]">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-14 space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-700 block">
            Transparent Rates · Naira (NGN)
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">
            Accommodation Rates &amp; Tiers
          </h2>
          <p className="text-sm sm:text-base text-[#334155] font-light leading-relaxed">
            Clear nightly rates across all rooms and suites — with no hidden fees.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {RATE_TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-xl p-6 sm:p-7 border flex flex-col justify-between transition-all ${
                tier.featured
                  ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B]'
                  : 'bg-[#FDF8E7] text-[#1E293B] border-[#E5D8B0] hover:border-[#8E7322]'
              }`}
            >
              <div className="space-y-4">
                <div>
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-[0.18em] block ${
                      tier.featured ? 'text-[#E5C158]' : 'text-gold-700'
                    }`}
                  >
                    {tier.units}
                  </span>
                  <h3
                    className={`text-xl font-bold mt-1 ${
                      tier.featured ? 'text-white' : 'text-[#1E293B]'
                    }`}
                  >
                    {tier.name}
                  </h3>
                </div>

                <div className="pt-2 border-t border-current/15">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`text-xs line-through ${
                        tier.featured ? 'text-[#FDF8E7]/60' : 'text-[#64748B]'
                      }`}
                    >
                      {formatCurrency(tier.originalRate)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#D4AF37]/20 text-[#B48A1E]">
                      {tier.discountLabel}
                    </span>
                  </div>
                  <span className="text-2xl sm:text-3xl font-bold">
                    {formatCurrency(tier.rate)}
                  </span>
                  <span
                    className={`text-xs ml-1.5 ${
                      tier.featured ? 'text-[#FDF8E7]/75' : 'text-[#475569]'
                    }`}
                  >
                    / {tier.period}
                  </span>
                </div>

                <p
                  className={`text-xs leading-relaxed ${
                    tier.featured ? 'text-[#FDF8E7]/85' : 'text-[#334155]'
                  }`}
                >
                  {tier.desc}
                </p>

                <ul className="space-y-2 pt-2">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs">
                      <Check
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          tier.featured ? 'text-[#E5C158]' : 'text-gold-700'
                        }`}
                      />
                      <span className={tier.featured ? 'text-[#FDF8E7]/90' : 'text-[#334155]'}>
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                <Link
                  href="/booking"
                  className={`w-full py-2.5 px-4 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
                    tier.featured
                      ? 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B]'
                      : 'bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7]'
                  }`}
                >
                  <span>Reserve Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Swimming Passes & Space Renting */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Swimming Passes */}
          <div className="lg:col-span-5 rounded-xl p-6 sm:p-7 bg-[#FDF8E7] border border-[#E5D8B0] flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-700 block">
                  Day Access · 10% Off
                </span>
                <h3 className="text-xl font-bold text-[#1E293B] mt-1">Swimming Pool Passes</h3>
                <p className="text-xs text-[#334155] mt-1">
                  Open to day visitors and guests — includes courtyard pool access and fresh towels.
                </p>
              </div>

              <div className="divide-y divide-[#E5D8B0] border-y border-[#E5D8B0]">
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-sm font-bold text-[#1E293B]">Adults</span>
                    <span className="text-xs text-[#475569]">Full day pool access</span>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <span className="text-xs line-through text-[#64748B]">{formatCurrency(5000)}</span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#D4AF37]/20 text-[#B48A1E]">
                        10% Off
                      </span>
                    </div>
                    <span className="text-lg font-bold text-[#1E293B]">{formatCurrency(4500)}</span>
                  </div>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-sm font-bold text-[#1E293B]">Kids</span>
                    <span className="text-xs text-[#475569]">Supervised pool access</span>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <span className="text-xs line-through text-[#64748B]">{formatCurrency(3000)}</span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#D4AF37]/20 text-[#B48A1E]">
                        10% Off
                      </span>
                    </div>
                    <span className="text-lg font-bold text-[#1E293B]">{formatCurrency(2700)}</span>
                  </div>
                </div>
              </div>
            </div>

            <Link
              href="/contact"
              className="w-full py-2.5 px-4 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
            >
              <span>Book Pool Pass</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Space Renting */}
          <div className="lg:col-span-7 rounded-xl p-6 sm:p-7 bg-[#FDF8E7] border border-[#E5D8B0] flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-700 block">
                  Private Hire · 10% Off
                </span>
                <h3 className="text-xl font-bold text-[#1E293B] mt-1">Space Renting</h3>
                <p className="text-xs text-[#334155] mt-1">
                  Reserve our signature spaces for private dinners, celebrations, and intimate gatherings.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {RENTABLE_SPACES.map((space) => (
                  <div
                    key={space.id}
                    className="p-4 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-bold text-[#1E293B]">{space.name}</span>
                      <div className="text-right shrink-0">
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-xs line-through text-[#64748B]">
                            {formatCurrency(space.originalRate)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#D4AF37]/20 text-[#B48A1E]">
                            10% Off
                          </span>
                        </div>
                        <span className="text-base font-bold text-[#1E293B]">
                          {formatCurrency(space.rate)}
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/spaces?space=${space.id}`}
                      className="w-full py-2 px-3 rounded-lg bg-[#FDF8E7] hover:bg-[#1E293B] text-[#1E293B] hover:text-[#FDF8E7] border border-[#E5D8B0] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Photos &amp; Details</span>
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            <Link
              href="/spaces"
              className="w-full py-2.5 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
            >
              <span>Book Space Hire</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
