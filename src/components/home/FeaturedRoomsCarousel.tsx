'use client';

import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import Link from 'next/link';
import { LazyImg } from '@/components/ui/LazyImage';
import { ChevronLeft, ChevronRight, ArrowRight, Users, BedDouble } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { ROOM_CATEGORY_MEDIA } from '@/lib/roomMedia';

export interface ShowcaseRoomCard {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  originalPrice: number;
  price: number;
  capacity: number;
  bedConfig: string;
  image: string;
  cta: string;
  targetRoomId: string;
}

const SHOWCASE_CARDS: ShowcaseRoomCard[] = [
  {
    id: 'classic',
    tag: 'Classic · 10% Off',
    title: 'Classic Room',
    subtitle:
      'Calm limestone tones, blackout drapery, and comfortable bedding for restful stays.',
    originalPrice: 45000,
    price: 40500,
    capacity: 2,
    bedConfig: '1 King Bed',
    image: ROOM_CATEGORY_MEDIA.classic.primaryImage,
    cta: 'View Classic',
    targetRoomId: ROOM_CATEGORY_MEDIA.classic.fallbackRoomId,
  },
  {
    id: 'deluxe',
    tag: 'Deluxe · 10% Off',
    title: 'Deluxe Room',
    subtitle:
      'Spacious layout with modern finishes, comfortable seating, and smart TV.',
    originalPrice: 55000,
    price: 49500,
    capacity: 2,
    bedConfig: '1 King Bed',
    image: ROOM_CATEGORY_MEDIA.deluxe.primaryImage,
    cta: 'View Deluxe',
    targetRoomId: ROOM_CATEGORY_MEDIA.deluxe.fallbackRoomId,
  },
  {
    id: 'executive',
    tag: 'Executive · 10% Off',
    title: 'Executive Suite',
    subtitle:
      'Generous suite with a dedicated living room area, smart TV, and complimentary breakfast.',
    originalPrice: 65000,
    price: 58500,
    capacity: 4,
    bedConfig: '1 California King',
    image: ROOM_CATEGORY_MEDIA.executive.primaryImage,
    cta: 'View Executive',
    targetRoomId: ROOM_CATEGORY_MEDIA.executive.fallbackRoomId,
  },
  {
    id: 'balcony',
    tag: 'Balcony View · 10% Off',
    title: 'Balcony Suite',
    subtitle:
      'Our signature suite featuring a dedicated living room area, private outdoor balcony, and scenic balcony views.',
    originalPrice: 70000,
    price: 63000,
    capacity: 4,
    bedConfig: '1 Super King',
    image: ROOM_CATEGORY_MEDIA.balcony.primaryImage,
    cta: 'View Balcony Suite',
    targetRoomId: ROOM_CATEGORY_MEDIA.balcony.fallbackRoomId,
  },
];

export function FeaturedRoomsCarousel() {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const posRef = useRef(0);
  const pendingAdjustRef = useRef(0);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Only the 4 unique cards exist in the DOM — recycled seamlessly as they scroll past
  const [cards, setCards] = useState<ShowcaseRoomCard[]>(SHOWCASE_CARDS);
  const [isPaused, setIsPaused] = useState(false);
  const [isInView, setIsInView] = useState(false);

  // Only run rAF when carousel is actually visible in the viewport (0% idle CPU off-screen)
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { rootMargin: '120px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const getCardStep = (): number => {
    const track = trackRef.current;
    if (!track || track.children.length < 2) return 600;
    const first = track.children[0] as HTMLElement;
    const second = track.children[1] as HTMLElement;
    return second.offsetLeft - first.offsetLeft;
  };

  // Synchronously compensate scrollLeft before browser paint after recycling a card
  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || pendingAdjustRef.current === 0) return;
    const nextPos = Math.max(0, el.scrollLeft + pendingAdjustRef.current);
    el.scrollLeft = nextPos;
    posRef.current = nextPos;
    pendingAdjustRef.current = 0;
  }, [cards]);

  // Continuous infinite scroll that recycles each card once it leaves the viewport
  useEffect(() => {
    if (!isInView) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    posRef.current = el.scrollLeft;
    let rafId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;

      if (!isPaused && el.scrollWidth > el.clientWidth) {
        const step = getCardStep();
        posRef.current += dt * 0.08;
        el.scrollLeft = Math.floor(posRef.current);

        // Once the first card has fully scrolled out of view, move it to the end
        if (step > 0 && el.scrollLeft >= step) {
          pendingAdjustRef.current = -step;
          setCards((prev) => [...prev.slice(1), prev[0]]);
        }
      } else {
        posRef.current = el.scrollLeft;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPaused, isInView]);

  const pauseBriefly = (ms = 1600) => {
    setIsPaused(true);
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      if (scrollContainerRef.current) {
        posRef.current = scrollContainerRef.current.scrollLeft;
      }
      setIsPaused(false);
    }, ms);
  };

  const handleStep = (direction: 'prev' | 'next') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const step = getCardStep();

    pauseBriefly(900);
    if (direction === 'next') {
      if (el.scrollLeft + step >= el.scrollWidth - el.clientWidth) {
        pendingAdjustRef.current = -step;
        setCards((prev) => [...prev.slice(1), prev[0]]);
      }
      el.scrollBy({ left: step, behavior: 'smooth' });
    } else {
      if (el.scrollLeft < step) {
        pendingAdjustRef.current = step;
        setCards((prev) => [prev[prev.length - 1], ...prev.slice(0, -1)]);
        requestAnimationFrame(() => {
          el.scrollBy({ left: -step, behavior: 'smooth' });
        });
      } else {
        el.scrollBy({ left: -step, behavior: 'smooth' });
      }
    }
  };

  return (
    <section ref={sectionRef} className="py-20 sm:py-24 bg-[#FDF8E7] border-b border-[#E5D8B0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-gold-700 block">
            Elewuro, Akobo, Ibadan
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#1E293B] tracking-tight">
            Rooms &amp; Suites
          </h2>
          <p className="text-sm sm:text-base text-[#334155] font-light leading-relaxed">
            Four thoughtfully crafted room categories — each with complimentary breakfast, free swimming, free Wi-Fi, and 24/7 power.
          </p>
        </div>

        {/* Arrow Controls + View All */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleStep('prev')}
            aria-label="Previous room category"
            className="w-11 h-11 rounded-full border border-ivory-400 bg-white hover:bg-[#1E293B] hover:text-white hover:border-navy-950 text-charcoal-800 flex items-center justify-center transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleStep('next')}
            aria-label="Next room category"
            className="w-11 h-11 rounded-full border border-ivory-400 bg-white hover:bg-[#1E293B] hover:text-white hover:border-navy-950 text-charcoal-800 flex items-center justify-center transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <Link
            href="/rooms"
            className="ml-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-ivory-400 bg-white hover:bg-ivory-200 text-xs font-semibold text-[#1E293B] transition-colors"
          >
            <span>View All Suites</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 4-Card Zero-Duplication Infinite Recycling Track */}
      <div
        ref={scrollContainerRef}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => {
          if (scrollContainerRef.current) {
            posRef.current = scrollContainerRef.current.scrollLeft;
          }
          setIsPaused(false);
        }}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => pauseBriefly(1500)}
        onWheel={() => pauseBriefly(1200)}
        className="w-full overflow-x-auto touch-pan-x py-3 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        <div ref={trackRef} className="flex w-max gap-5 sm:gap-6 px-4 sm:px-6">
          {cards.map((card) => (
            <article
              key={card.id}
              className="group flex-shrink-0 w-[86vw] sm:w-[560px] lg:w-[620px] min-h-[380px] sm:min-h-[300px] flex flex-col sm:flex-row overflow-hidden rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] shadow-luxury hover:shadow-luxury-lg hover:-translate-y-1 transition-all duration-500 ease-out"
            >
              {/* Left Half: Content */}
              <div className="w-full sm:w-1/2 p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <span className="text-[11px] uppercase tracking-[0.16em] text-gold-700 font-bold block">
                    {card.tag}
                  </span>
                  <h3 className="text-2xl font-bold text-[#1E293B] leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed line-clamp-3">
                    {card.subtitle}
                  </p>
                  <div className="flex items-center gap-4 pt-1 text-[11px] text-[#475569] font-medium">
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
                    <span className="block text-[10px] uppercase tracking-wider text-[#475569]">
                      Per Night ·{' '}
                      <span className="line-through text-[#64748B]">
                        {formatCurrency(card.originalPrice)}
                      </span>
                    </span>
                    <span className="text-lg sm:text-xl font-bold text-[#1E293B]">
                      {formatCurrency(card.price)}
                    </span>
                  </div>

                  <Link
                    href={`/rooms/${card.targetRoomId}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1E293B] hover:bg-gold-600 text-ivory-50 hover:text-navy-950 px-4 py-2.5 text-xs font-semibold transition-all duration-300 shadow-sm shrink-0"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>

              {/* Right Half: 50% Image */}
              <div className="w-full sm:w-1/2 h-52 sm:h-auto relative overflow-hidden bg-ivory-200 flex-shrink-0">
                <LazyImg
                  src={card.image}
                  alt={card.title}
                  shimmerTone="warm"
                  className="w-full h-full object-cover group-hover:scale-105"
                />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
