'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, ArrowRight, Users, BedDouble } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';

export interface ShowcaseRoomCard {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  price: number;
  capacity: number;
  bedConfig: string;
  image: string;
  cta: string;
  targetRoomId: string;
}

const SHOWCASE_CARDS: ShowcaseRoomCard[] = [
  {
    id: 'card-101',
    tag: 'Room 101 · Standard Deluxe',
    title: 'Quiet Courtyard Deluxe',
    subtitle: 'Warm oak millwork, breathable cotton linens, rainfall shower, and calm garden light.',
    price: 65000,
    capacity: 2,
    bedConfig: '1 King Bed',
    image: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80',
    cta: 'View Room 101',
    targetRoomId: 'room-101',
  },
  {
    id: 'card-107',
    tag: 'Room 107 · Garden Deluxe',
    title: 'Patio Garden Retreat',
    subtitle: 'Ground-wing corner room with private patio seating and direct access to the pool deck.',
    price: 75000,
    capacity: 2,
    bedConfig: '1 King Bed',
    image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=900&q=80',
    cta: 'View Room 107',
    targetRoomId: 'room-107',
  },
  {
    id: 'card-201',
    tag: 'Room 201 · Executive Suite',
    title: 'Upper Floor Executive',
    subtitle: 'Sunlit second-floor salon with walk-in wardrobe, dual vanity, and quiet study nook.',
    price: 125000,
    capacity: 3,
    bedConfig: '1 California King',
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=80',
    cta: 'View Suite 201',
    targetRoomId: 'room-201',
  },
  {
    id: 'card-204',
    tag: 'Room 204 · Grand Luxury Suite',
    title: 'Signature Grand Suite',
    subtitle: 'Private dining salon, freestanding soaking tub, dual rainshowers, and lounge priority.',
    price: 165000,
    capacity: 4,
    bedConfig: '1 King + Lounge',
    image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=80',
    cta: 'View Suite 204',
    targetRoomId: 'room-204',
  },
  {
    id: 'card-apt-1',
    tag: 'Apartment 1 · Residence Wing',
    title: 'One-Bedroom Apartment',
    subtitle: 'Self-contained residence with full kitchenette, private dining area, and balcony terrace.',
    price: 240000,
    capacity: 4,
    bedConfig: '1 Master King + Living',
    image: 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=900&q=80',
    cta: 'View Apartment 1',
    targetRoomId: 'room-apt-1',
  },
  {
    id: 'card-apt-3',
    tag: 'Apartment 3 · Flagship Residence',
    title: 'Two-Bedroom Residence',
    subtitle: 'Full chef kitchen, wrap terrace, private dining for six, and dedicated residence host.',
    price: 295000,
    capacity: 6,
    bedConfig: '2 Master King Suites',
    image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80',
    cta: 'View Apartment 3',
    targetRoomId: 'room-apt-3',
  },
];

export function FeaturedRoomsCarousel() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  // Seamless infinite scroll driven by scrollLeft so cards never leave blank space
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let rafId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;

      if (!isPaused && el.scrollWidth > el.clientWidth) {
        const halfWidth = el.scrollWidth / 2;
        el.scrollLeft += (dt * 0.055); // smooth ~55px/sec
        if (el.scrollLeft >= halfWidth) {
          el.scrollLeft -= halfWidth;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPaused]);

  const handleStep = (direction: 'prev' | 'next') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const halfWidth = el.scrollWidth / 2;
    const stepSize = 580;

    if (direction === 'next') {
      if (el.scrollLeft + stepSize >= halfWidth) {
        el.scrollLeft -= halfWidth;
      }
      el.scrollBy({ left: stepSize, behavior: 'smooth' });
    } else {
      if (el.scrollLeft - stepSize <= 0) {
        el.scrollLeft += halfWidth;
      }
      el.scrollBy({ left: -stepSize, behavior: 'smooth' });
    }
  };

  // Duplicate 6 cards once for seamless infinite loop
  const loopedCards = [...SHOWCASE_CARDS, ...SHOWCASE_CARDS];

  return (
    <section className="py-20 sm:py-24 bg-[#FAF8F5] border-b border-ivory-300 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
            14 Rooms (101–204) &amp; 3 Private Apartments
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-charcoal-900 tracking-tight">
            Accommodations &amp; Residences
          </h2>
          <p className="text-sm sm:text-base text-charcoal-600 font-light leading-relaxed">
            Calm, thoughtfully proportioned spaces in Oyo State — crafted with natural timber, warm ivory stone, and unhurried comfort.
          </p>
        </div>

        {/* Arrow Controls + View All */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleStep('prev')}
            aria-label="Previous accommodation"
            className="w-11 h-11 rounded-full border border-ivory-400 bg-white hover:bg-navy-950 hover:text-white hover:border-navy-950 text-charcoal-800 flex items-center justify-center transition-all shadow-sm active:scale-95"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleStep('next')}
            aria-label="Next accommodation"
            className="w-11 h-11 rounded-full border border-ivory-400 bg-white hover:bg-navy-950 hover:text-white hover:border-navy-950 text-charcoal-800 flex items-center justify-center transition-all shadow-sm active:scale-95"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <Link
            href="/rooms"
            className="ml-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-ivory-400 bg-white hover:bg-ivory-200 text-xs font-semibold text-charcoal-900 transition-colors"
          >
            <span>View All 17 Units</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Seamless Infinite Scrolling Track of 6 Bigger Half-Image Cards */}
      <div
        ref={scrollContainerRef}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setTimeout(() => setIsPaused(false), 1800)}
        className="w-full overflow-x-auto snap-x snap-mandatory sm:snap-none touch-pan-x [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        <div className="flex w-max gap-5 sm:gap-6 px-4 sm:px-8 py-3">
          {loopedCards.map((card, idx) => (
            <article
              key={`${card.id}-${idx}`}
              className="group snap-center sm:snap-align-none flex-shrink-0 w-[86vw] sm:w-[560px] lg:w-[620px] min-h-[380px] sm:min-h-[300px] flex flex-col sm:flex-row overflow-hidden rounded-2xl bg-[#F4F1EA] border border-[#E5E0D5] shadow-luxury hover:shadow-luxury-lg hover:-translate-y-1 transition-all duration-500 ease-out"
            >
              {/* Left Half: Content */}
              <div className="w-full sm:w-1/2 p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <span className="text-[11px] uppercase tracking-[0.16em] text-gold-700 font-bold block">
                    {card.tag}
                  </span>
                  <h3 className="text-2xl font-bold text-charcoal-900 leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-charcoal-600 leading-relaxed line-clamp-3">
                    {card.subtitle}
                  </p>
                  <div className="flex items-center gap-4 pt-1 text-[11px] text-charcoal-500 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <BedDouble className="w-3.5 h-3.5 text-gold-600" />
                      {card.bedConfig}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-gold-600" />
                      {card.capacity} Guests
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E0D5] flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-charcoal-500">
                      Per Night
                    </span>
                    <span className="text-lg sm:text-xl font-bold text-charcoal-900">
                      {formatCurrency(card.price)}
                    </span>
                  </div>

                  <Link
                    href={`/rooms/${card.targetRoomId}`}
                    className="inline-flex items-center gap-2 rounded-full bg-navy-950 hover:bg-gold-600 text-ivory-50 hover:text-navy-950 px-4 py-2.5 text-xs font-semibold transition-all duration-300 shadow-sm"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>

              {/* Right Half: Exactly 50% Image */}
              <div className="w-full sm:w-1/2 h-52 sm:h-auto relative overflow-hidden bg-ivory-200 flex-shrink-0">
                <Image
                  src={card.image}
                  alt={card.title}
                  fill
                  sizes="(max-width: 640px) 90vw, 310px"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
