'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Star,
  Plus,
  Sparkles,
} from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import { MediaCarousel, type MediaSlide } from '@/components/ui/MediaCarousel';
import { LodgerFeaturesSection } from '@/components/home/LodgerFeaturesSection';

const EASE = [0.22, 1, 0.36, 1] as const;

const SUITES_SHOWCASE: Array<{
  id: string;
  label: string;
  name: string;
  dimensions: string;
  originalRate: number;
  rate: number;
  desc: string;
  media: MediaSlide[];
}> = [
    {
      id: 'classic',
      label: 'Classic',
      name: 'Classic Room',
      dimensions: '32 sqm · King Bed · Courtyard View',
      originalRate: 45000,
      rate: 40500,
      desc: 'Calm limestone tones, handcrafted Nigerian Iroko millwork, blackout drapery, and a dedicated workspace for restful solo or couple stays.',
      media: [
        { src: '/IMG_0674.JPG', alt: 'Classic Room' },
        { src: '/IMG_0735.JPG', alt: 'Classic Room Interior' },
        { src: '/images/hero-hotel.jpg', alt: 'Courtyard Pool View' },
        { src: '/hero.jpg', alt: 'Paramount Place Grounds' },
        { src: '/IMG_0351.mov', type: 'video', poster: '/IMG_0674.JPG', alt: 'Classic Room Video Tour' },
      ],
    },
    {
      id: 'deluxe',
      label: 'Deluxe',
      name: 'Deluxe Room',
      dimensions: '40 sqm · King Bed · Workstation',
      originalRate: 55000,
      rate: 49500,
      desc: 'Spacious layout with bespoke finishes, rainfall shower, smart entertainment, and priority poolside dining service.',
      media: [
        { src: '/IMG_0812.JPG', alt: 'Deluxe Room' },
        { src: '/IMG_0764.JPG', alt: 'Deluxe Room Interior' },
        { src: '/IMG_0735.JPG', alt: 'Deluxe Room Detail' },
        { src: '/images/hero-hotel.jpg', alt: 'Courtyard Pool View' },
        { src: '/IMG_0374.mov', type: 'video', poster: '/IMG_0812.JPG', alt: 'Deluxe Room Video Tour' },
      ],
    },
    {
      id: 'executive',
      label: 'Executive Suite',
      name: 'Executive Suite',
      dimensions: '52 sqm · King Bed · Private Lounge Area',
      originalRate: 65000,
      rate: 58500,
      desc: 'Generous living space with private lounge seating, smart OLED TV, and complimentary morning breakfast.',
      media: [
        { src: '/IMG_0777.JPG', alt: 'Executive Suite' },
        { src: '/IMG_0764.JPG', alt: 'Executive Suite Lounge' },
        { src: '/E247B97F-D6BC-47C8-97D2-A92687C46049.JPG.jpeg', alt: 'Executive Suite Detail' },
        { src: '/images/hero-hotel.jpg', alt: 'Courtyard Pool View' },
        { src: '/IMG_0356.mov', type: 'video', poster: '/IMG_0777.JPG', alt: 'Executive Suite Video Tour' },
      ],
    },
    {
      id: 'balcony',
      label: 'Balcony Suite',
      name: 'Balcony Suite',
      dimensions: '64 sqm · Super King · Balcony View',
      originalRate: 70000,
      rate: 63000,
      desc: 'Our signature suite featuring a private outdoor balcony with scenic balcony views, soaking tub, and curated minibar.',
      media: [
        { src: '/IMG_0697.JPG', alt: 'Balcony Suite' },
        { src: '/IMG_0777.JPG', alt: 'Balcony Suite Living Space' },
        { src: '/hero.jpg', alt: 'Paramount Place View' },
        { src: '/images/hero-hotel.jpg', alt: 'Courtyard Pool View' },
        { src: '/IMG_0383.mov', type: 'video', poster: '/IMG_0697.JPG', alt: 'Balcony Suite Video Tour' },
      ],
    },
  ];

const TESTIMONIALS = [
  {
    quote:
      'The quietest stay I have had in Ibadan. Uninterrupted power, spotless rooms, and the Suya from the kitchen was unforgettable.',
    author: 'Dr. Tunde Adeyemi',
    role: 'Visiting Consultant · Lagos',
  },
  {
    quote:
      'Having one passkey for our suite, poolside dinner, and checkout made our four-night family trip completely effortless.',
    author: 'Amaka Okafor',
    role: 'Balcony Suite Guest · Abuja',
  },
  {
    quote:
      'High-speed free Wi-Fi held up through back-to-back video calls, and the complimentary breakfast and pool access made our stay effortless. Truly thoughtful hospitality.',
    author: 'Chidi Nwosu',
    role: 'Executive Suite Guest · Port Harcourt',
  },
];

const FAQS = [
  {
    q: 'What are the standard check-in and check-out times?',
    a: 'Check-in is open from 12:00 PM to 12:00 AM (midnight) and check-out is at 12:00 PM noon. Early check-in or late check-out can be arranged subject to room availability.',
  },
  {
    q: 'What complimentary features are included for lodgers?',
    a: 'Every stay includes 24/7 uninterrupted power, free Wi-Fi and streaming platforms (Netflix, Prime & more), complimentary breakfast, free swimming, complimentary laundry, and secure gated parking.',
  },
];

function CountUpNumber({ target, suffix = '' }: { target: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const totalFrames = 36;
    const timer = setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (frame >= totalFrames) clearInterval(timer);
    }, 24);
    return () => clearInterval(timer);
  }, [inView, target]);

  return (
    <span ref={ref}>
      {val}
      {suffix}
    </span>
  );
}

/** Shared section header — identical to the home page header pattern */
function SectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="max-w-2xl mb-14 space-y-2">
      <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
        {eyebrow}
      </span>
      <h2 className="text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">{title}</h2>
      {subtitle && (
        <p className="text-sm sm:text-base text-[#334155] font-light leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
  );
}

export default function AboutPage() {
  const [activeSuiteId, setActiveSuiteId] = useState(SUITES_SHOWCASE[0].id);
  const activeSuite =
    SUITES_SHOWCASE.find((s) => s.id === activeSuiteId) || SUITES_SHOWCASE[0];

  const [testimonialIdx, setTestimonialIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setTestimonialIdx((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 5500);
    return () => clearInterval(id);
  }, []);

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[#FDF8E7] text-[#1E293B]">
      {/* Page Header — identical pattern to Rooms & Suites and other pages */}
      <div className="pt-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="mb-10 text-center max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
            About Paramount Place
          </h1>
          <p className="mt-3 text-sm text-[#334155] leading-relaxed font-light">
            A quiet new sanctuary in Ibadan, Oyo State — curated rooms, suites, and one seamless stay account for rooms, dining, and lounge.
          </p>
        </div>
      </div>

      {/* 1. INTRO — same layout language as the home page sections */}
      <section className="pb-20 sm:pb-24 px-4 sm:px-6 lg:px-8 bg-[#FDF8E7] border-b border-[#E5D8B0]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <motion.span
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block"
            >
              About Paramount Place · Elewuro, Akobo, Ibadan
            </motion.span>
            <motion.h2
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
              className="text-3xl sm:text-4xl font-bold text-[#1E293B] leading-[1.12] tracking-tight"
            >
              Quiet Hospitality in the Heart of Akobo
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
              className="text-sm sm:text-base text-[#334155] font-light leading-relaxed max-w-xl"
            >
              Designed as an unhurried sanctuary in Oyo State — combining curated guest rooms and suites, freshly prepared Nigerian and continental dining, and seamless digital stay billing.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3, ease: EASE }}
              className="flex flex-wrap items-center gap-3 pt-2"
            >
              <Link
                href="/booking"
                className="px-7 py-3.5 bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs uppercase tracking-[0.18em] font-bold rounded-lg transition-colors flex items-center gap-2"
              >
                <Calendar className="w-4 h-4" />
                <span>Reserve Your Stay</span>
              </Link>
              <Link
                href="/rooms"
                className="px-6 py-3.5 bg-[#FBF5DF] hover:bg-[#E5D8B0]/50 border border-[#E5D8B0] text-[#1E293B] text-xs uppercase tracking-[0.18em] font-semibold rounded-lg transition-colors flex items-center gap-2"
              >
                <span>Explore Rooms</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>
          </div>

          <motion.div
            initial={{ scale: 1.04, opacity: 0.9 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1, ease: EASE }}
            className="lg:col-span-6 relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E5D8B0]"
          >
            <Image
              src="/IMG_0738.JPG"
              alt="Paramount Place Courtyard Pool"
              fill
              priority
              className="object-cover"
            />
          </motion.div>
        </div>
      </section>

      {/* 2. FEATURES FOR LODGERS */}
      <LodgerFeaturesSection />

      {/* 3. SPACES SHOWCASE */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FDF8E7] border-b border-[#E5D8B0]">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Accommodations"
            title="Spaces & Suites Showcase"
            subtitle="Four ways to stay at Paramount Place — each with transparent nightly rates in Naira."
          />

          <div className="flex flex-wrap gap-2 mb-8">
            {SUITES_SHOWCASE.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSuiteId(tab.id)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${activeSuiteId === tab.id
                  ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B]'
                  : 'bg-[#FBF5DF] text-[#1E293B] border-[#E5D8B0] hover:border-[#8E7322]'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeSuite.id}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.38, ease: EASE }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-[#FBF5DF] border border-[#E5D8B0] rounded-xl p-5 sm:p-8"
            >
              <div className="lg:col-span-7 w-full">
                <MediaCarousel
                  key={activeSuite.id}
                  slides={activeSuite.media}
                  aspectClassName="aspect-[16/10]"
                  className="rounded-lg border border-[#E5D8B0]"
                />
              </div>
              <div className="lg:col-span-5 space-y-5">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
                    {activeSuite.dimensions}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">{activeSuite.name}</h3>
                </div>
                <p className="text-sm text-[#334155] leading-relaxed font-light">{activeSuite.desc}</p>
                <div className="pt-4 border-t border-[#E5D8B0] flex items-center justify-between gap-4">
                  <div>
                    <span className="block text-xs text-[#475569]">
                      Starting from{' '}
                      <span className="line-through text-[#64748B] ml-1">
                        {formatCurrency(activeSuite.originalRate)}
                      </span>
                    </span>
                    <span className="text-2xl font-bold text-[#1E293B]">{formatCurrency(activeSuite.rate)}</span>
                    <span className="text-xs text-[#475569]"> / night</span>
                  </div>
                  <Link
                    href="/booking"
                    className="px-5 py-2.5 bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs uppercase tracking-wider font-semibold rounded-lg transition-colors flex items-center gap-2"
                  >
                    <span>Book Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 4. BUILT AROUND YOUR COMFORT */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FBF5DF] border-b border-[#E5D8B0]">
        <div className="max-w-7xl mx-auto">
          <SectionHeader eyebrow="The Experience" title="Built Around Your Comfort" />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                title: 'Curated Rooms & Suites',
                subtitle: 'Sunlit interiors tailored for rest and extended stays',
                href: '/rooms',
                image: '/IMG_0674.JPG',
              },
              {
                title: 'Paramount Special Kitchen',
                subtitle: 'Sizzling Suya, Grilled Fish, Asun & evening cocktails',
                href: '/dining',
                image: '/IMG_0781.JPG',
              },
              {
                title: '24-Hour Service & Digital Passkey',
                subtitle: 'Warm concierge reception and unified stay billing',
                href: '/manage',
                image: '/IMG_0836.webp',
              },
            ].map((card, idx) => (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.55, delay: idx * 0.1, ease: EASE }}
              >
                <Link
                  href={card.href}
                  className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-[#E5D8B0] block"
                >
                  <Image
                    src={card.image}
                    alt={card.title}
                    fill
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1E293B]/90 via-[#1E293B]/30 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-6 text-[#FDF8E7] space-y-2">
                    <h3 className="text-xl font-bold">{card.title}</h3>
                    <p className="text-xs text-[#FDF8E7]/85 leading-relaxed">{card.subtitle}</p>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5C158] pt-1">
                      <span>Explore</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. LOCATION & SOCIAL PROOF */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FDF8E7] border-b border-[#E5D8B0]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6">
            <SectionHeader eyebrow="Location · Elewuro, Akobo, Ibadan" title="Connected to Everything in Ibadan" />

            <div className="grid grid-cols-3 gap-4 py-5 border-y border-[#E5D8B0] -mt-4">
              {[
                { n: 24, s: '/7', l: 'Power & Security' },
                { n: 10, s: '%', l: 'Launch Discount' },
                { n: 4, s: '', l: 'Suite Categories' },
              ].map((stat) => (
                <div key={stat.l}>
                  <div className="text-3xl sm:text-4xl font-bold text-[#1E293B]">
                    <CountUpNumber target={stat.n} suffix={stat.s} />
                  </div>
                  <span className="text-xs text-[#475569]">{stat.l}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-[#1E293B] text-[#FDF8E7] rounded-xl p-8 sm:p-10 space-y-6">
              <div className="flex items-center gap-1">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} className="w-4 h-4 fill-[#E5C158] text-[#E5C158]" />
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.div
                  key={testimonialIdx}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45 }}
                  className="space-y-4"
                >
                  <p className="text-lg sm:text-xl font-light leading-relaxed">
                    &ldquo;{TESTIMONIALS[testimonialIdx].quote}&rdquo;
                  </p>
                  <div className="pt-3 border-t border-white/15">
                    <div className="text-sm font-bold text-[#E5C158]">{TESTIMONIALS[testimonialIdx].author}</div>
                    <div className="text-xs text-[#FDF8E7]/75">{TESTIMONIALS[testimonialIdx].role}</div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ — Balanced 12-Column Editorial Split */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FBF5DF] border-b border-[#E5D8B0]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
                Guest Information
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">
                Frequently Asked Questions
              </h2>
              <p className="text-sm sm:text-base text-[#334155] font-light leading-relaxed">
                Everything you need to know before arriving at Paramount Place in Elewuro, Akobo, Ibadan.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#E5D8B0] border-y border-[#E5D8B0]">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left py-2 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-[#1E293B]">{faq.q}</span>
                    <Plus
                      className={`w-4 h-4 text-gold-700 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-45' : 'rotate-0'
                        }`}
                    />
                  </button>
                  <div
                    className={`grid transition-all duration-300 ease-out ${isOpen ? 'grid-rows-[1fr] opacity-100 pt-2' : 'grid-rows-[0fr] opacity-0'
                      }`}
                  >
                    <div className="overflow-hidden">
                      <p className="text-sm text-[#334155] leading-relaxed font-light">{faq.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. CLOSING BANNER */}
      <section className="relative py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#1E293B] text-[#FDF8E7] overflow-hidden">
        <Image
          src="/IMG_0836.webp"
          alt="Paramount Place Evening Pool"
          fill
          className="object-cover opacity-20"
        />
        <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">Plan Your Visit to Paramount Place</h2>
          <p className="text-sm sm:text-base text-[#FDF8E7]/85 font-light max-w-xl mx-auto">
            Reserve your room or suite directly for instant confirmation and your personal stay passkey.
          </p>
          <Link
            href="/booking"
            className="group relative inline-flex items-center gap-2.5 px-8 py-4 bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs uppercase tracking-[0.2em] font-bold rounded-lg overflow-hidden transition-colors"
          >
            <span className="relative z-10 flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>Reserve Your Stay</span>
            </span>
            <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </Link>
        </div>
      </section>
    </div>
  );
}
