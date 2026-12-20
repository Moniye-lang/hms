'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Wifi, KeyRound, Coffee, Waves, Car } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1] as const;

const LODGER_FEATURES = [
  {
    icon: ShieldCheck,
    title: '24/7 Uninterrupted Power',
    desc: 'Dual-redundancy power & solar backup',
  },
  {
    icon: Wifi,
    title: 'Free Wi-Fi & Free Streaming',
    desc: 'High-speed free Wi-Fi, Netflix, Prime & more',
  },
  {
    icon: KeyRound,
    title: 'Complimentary Free Laundry',
    desc: 'Freshly pressed laundry included with your stay',
  },
  {
    icon: Coffee,
    title: 'Complimentary Breakfast',
    desc: 'Fresh morning breakfast included with your stay',
  },
  {
    icon: Waves,
    title: 'Free Swimming',
    desc: 'Complimentary courtyard pool access for all lodgers',
  },
  {
    icon: Car,
    title: 'Secure Gated Parking',
    desc: '24-hour uniformed security & CCTV',
  },
];

export const LodgerFeaturesSection: React.FC = () => {
  return (
    <section className="py-12 sm:py-16 bg-[#FBF5DF] border-y border-[#E5D8B0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 space-y-1.5">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
            Included With Every Stay
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
            Features for Lodgers
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#E5D8B0] border border-[#E5D8B0] rounded-xl overflow-hidden">
          {LODGER_FEATURES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE }}
                className="p-6 sm:p-7 bg-[#FBF5DF] hover:bg-[#FDF8E7] transition-colors flex items-start gap-4"
              >
                <div className="w-10 h-10 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] flex items-center justify-center shrink-0 text-gold-700">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1E293B]">{item.title}</h3>
                  <p className="text-xs text-[#475569] mt-0.5">{item.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
