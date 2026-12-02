'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { ArrowUpRight, ChevronDown, Calendar } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1] as const;

interface FloaterItem {
  id: string;
  src: string;
  title: string;
  top: string;
  left: string;
  width: string;
  speed: number;
  floatAnim: string;
}

const FLOATERS: FloaterItem[] = [
  {
    id: 'fl-1',
    src: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=600&q=80',
    title: 'Standard Deluxe Room',
    top: '13%',
    left: '7%',
    width: 'clamp(115px, 13vw, 195px)',
    speed: -18,
    floatAnim: 'animate-float-slow',
  },
  {
    id: 'fl-2',
    src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=600&q=80',
    title: 'Executive Suite Salon',
    top: '11%',
    left: '74%',
    width: 'clamp(125px, 14vw, 210px)',
    speed: -24,
    floatAnim: 'animate-float-gentle',
  },
  {
    id: 'fl-3',
    src: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80',
    title: 'Paramount Restaurant',
    top: '62%',
    left: '6%',
    width: 'clamp(120px, 13.5vw, 200px)',
    speed: 22,
    floatAnim: 'animate-float-gentle',
  },
  {
    id: 'fl-4',
    src: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=600&q=80',
    title: 'Evening Lounge',
    top: '20%',
    left: '44%',
    width: 'clamp(105px, 11vw, 165px)',
    speed: -30,
    floatAnim: 'animate-float-slow',
  },
  {
    id: 'fl-5',
    src: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=600&q=80',
    title: 'Private Fitness Studio',
    top: '68%',
    left: '43%',
    width: 'clamp(110px, 11.5vw, 170px)',
    speed: 26,
    floatAnim: 'animate-float-slow',
  },
  {
    id: 'fl-6',
    src: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=600&q=80',
    title: 'Private Residence Apartment',
    top: '60%',
    left: '76%',
    width: 'clamp(125px, 14vw, 210px)',
    speed: 18,
    floatAnim: 'animate-float-gentle',
  },
];

const Floater = React.memo(
  ({ item, index, progress }: { item: FloaterItem; index: number; progress: any }) => {
    const [loaded, setLoaded] = useState(false);

    const y = useTransform(progress, [0, 0.45], ['0vh', `${item.speed}vh`]);
    const opacity = useTransform(progress, [0.12, 0.36], [1, 0]);
    const scale = useTransform(progress, [0, 0.45], [1, 0.82]);

    const isMobileVisible = index === 0 || index === 5;

    return (
      <motion.div
        className={`absolute ${isMobileVisible ? 'block' : 'hidden md:block'} pointer-events-none transform-gpu will-change-transform`}
        style={{ top: item.top, left: item.left, width: item.width, minWidth: '105px', y, opacity, scale }}
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.08 + index * 0.06, ease: EASE }}
      >
        <div className={`${item.floatAnim} group pointer-events-auto`}>
          <div className="overflow-hidden rounded-xl bg-ivory-50 p-1.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.16)] border border-ivory-300/90 hover:border-gold-400 transition-all duration-300">
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-ivory-200">
              {!loaded && (
                <div className="absolute inset-0 bg-gradient-to-r from-ivory-200 via-ivory-100 to-ivory-200 animate-pulse" />
              )}
              <Image
                src={item.src}
                alt={item.title}
                fill
                sizes="(max-width: 768px) 120px, 16vw"
                className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                  loaded ? 'opacity-100' : 'opacity-0'
                }`}
                onLoad={() => setLoaded(true)}
              />
            </div>
          </div>
        </div>
      </motion.div>
    );
  }
);

Floater.displayName = 'Floater';

export function ExpandingHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mainImageLoaded, setMainImageLoaded] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    restDelta: 0.001,
  });

  // 1. Split Wordmark: "paramount" + "place." parts smoothly on scroll
  const titleOpacity = useTransform(smoothProgress, [0, 0.32], [1, 0]);
  const titleXLeft = useTransform(smoothProgress, [0, 0.42], ['0vw', '-48vw']);
  const titleXRight = useTransform(smoothProgress, [0, 0.42], ['0vw', '48vw']);

  // 2. Center Expanding Portal
  const imgW = useTransform(smoothProgress, [0, 0.48], ['0vw', '100vw']);
  const imgH = useTransform(smoothProgress, [0, 0.48], ['38vh', '100%']);
  const imgOpacity = useTransform(smoothProgress, [0, 0.03, 0.48], [0, 1, 1]);
  const imgRadius = useTransform(smoothProgress, [0, 0.42], ['20px', '0px']);

  // 3. Calm Dark Scrim & Headline Reveal
  const overlayOpacity = useTransform(smoothProgress, [0.38, 0.65], [0, 0.56]);
  const headOpacity = useTransform(smoothProgress, [0.45, 0.72], [0, 1]);
  const headY = useTransform(smoothProgress, [0.45, 0.72], [24, 0]);
  const hintOpacity = useTransform(smoothProgress, [0, 0.1], [1, 0]);

  const handleScrollToExpand = () => {
    if (!containerRef.current) return;
    const targetY = containerRef.current.offsetTop + containerRef.current.offsetHeight * 0.62;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  return (
    <div
      ref={containerRef}
      id="top"
      className="relative h-[205vh] sm:h-[245vh] w-full max-w-full bg-[#FAF8F5] overflow-x-clip"
    >
      <div className="sticky top-0 h-[100dvh] max-h-[100dvh] w-full max-w-full overflow-hidden flex items-center justify-center bg-[#FAF8F5]">
        {/* Mobile Ambient Backdrop */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden block md:hidden">
          <Image
            src="/images/hero-hotel.jpg"
            alt="Paramount Place Courtyard Pool in Ibadan, Oyo State"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-25 scale-105 blur-[1px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#FAF8F5]/70 via-[#FAF8F5]/50 to-[#FAF8F5]/95" />
        </div>

        {/* 1. Split Wordmark */}
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none overflow-hidden select-none px-4 w-full max-w-full">
          <div className="flex items-baseline justify-center flex-nowrap transform-gpu gap-2 sm:gap-4">
            <motion.span
              aria-hidden="true"
              style={{ opacity: titleOpacity, x: titleXLeft }}
              className="select-none font-serif text-[11vw] sm:text-[9.5vw] font-bold lowercase leading-[0.85] tracking-[-0.03em] text-navy-950 whitespace-nowrap will-change-transform"
            >
              paramount
            </motion.span>
            <motion.span
              aria-hidden="true"
              style={{ opacity: titleOpacity, x: titleXRight }}
              className="select-none font-serif text-[11vw] sm:text-[9.5vw] font-normal italic lowercase leading-[0.85] tracking-[-0.02em] text-gold-600 relative flex items-baseline whitespace-nowrap will-change-transform"
            >
              place
              <span className="inline-block w-2.5 h-2.5 sm:w-4 sm:h-4 rounded-full bg-gold-500 ml-1 sm:ml-2 align-baseline" />
            </motion.span>
          </div>
          <span className="sr-only">Paramount Place — Oyo State, Nigeria</span>
        </div>

        {/* 2. Floating Hospitality Cards */}
        <div className="absolute inset-0 z-15 pointer-events-none overflow-hidden">
          {FLOATERS.map((item, i) => (
            <Floater key={item.id} item={item} index={i} progress={smoothProgress} />
          ))}
        </div>

        {/* 3. Expanding Center Pool & Terrace Image */}
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none overflow-hidden w-full max-w-full">
          <motion.div
            style={{
              width: imgW,
              height: imgH,
              opacity: imgOpacity,
              borderRadius: imgRadius,
            }}
            className="relative overflow-hidden shadow-[0_30px_90px_-20px_rgba(15,23,42,0.45)] max-w-full transform-gpu will-change-transform bg-navy-950"
          >
            {!mainImageLoaded && (
              <div className="absolute inset-0 bg-gradient-to-tr from-navy-950 via-navy-900 to-charcoal-900 animate-pulse" />
            )}
            <Image
              src="/images/hero-hotel.jpg"
              alt="Paramount Place Courtyard Pool in Oyo State"
              fill
              priority
              sizes="100vw"
              className={`object-cover object-center scale-105 transition-opacity duration-500 ${
                mainImageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              onLoad={() => setMainImageLoaded(true)}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />
            <motion.div
              style={{ opacity: overlayOpacity }}
              className="absolute inset-0 bg-navy-950 will-change-transform"
            />
          </motion.div>
        </div>

        {/* 4. Revealed Editorial Headline */}
        <motion.div
          style={{ opacity: headOpacity, y: headY }}
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-4 sm:px-6 text-center max-w-full overflow-hidden transform-gpu will-change-transform"
        >
          <div className="space-y-4 sm:space-y-5 max-w-3xl mx-auto pointer-events-auto py-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-navy-950/85 text-gold-300 border border-gold-400/35 rounded-full text-[11px] font-sans font-semibold uppercase tracking-[0.2em] backdrop-blur-md">
              <span>Ibadan · Oyo State, Nigeria</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight text-white leading-[1.08] drop-shadow-xl">
              Paramount Place
            </h1>

            <p className="font-sans text-ivory-100/90 text-sm sm:text-base md:text-lg max-w-xl mx-auto font-light leading-relaxed">
              A quiet new sanctuary of modern hospitality — 14 curated rooms, 3 private apartments, poolside dining, lounge, and fitness studio.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 w-full max-w-xs sm:max-w-none mx-auto">
              <Link
                href="/booking"
                className="w-full sm:w-auto px-7 py-3.5 bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs uppercase tracking-[0.18em] font-bold rounded-lg transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95"
              >
                <Calendar className="w-4 h-4" />
                <span>Reserve Your Stay</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                href="/rooms"
                className="w-full sm:w-auto px-6 py-3.5 bg-white/10 hover:bg-white text-white hover:text-navy-950 border border-white/35 text-xs uppercase tracking-[0.18em] font-semibold rounded-lg transition-all backdrop-blur-md active:scale-95 text-center"
              >
                <span>Explore Rooms &amp; Apartments</span>
              </Link>
            </div>
          </div>
        </motion.div>

        {/* 5. Scroll Prompt */}
        <motion.div
          style={{ opacity: hintOpacity }}
          className="absolute bottom-5 sm:bottom-8 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5 cursor-pointer pointer-events-auto"
          onClick={handleScrollToExpand}
        >
          <span className="font-sans text-[10px] uppercase tracking-[0.26em] font-semibold text-navy-900 bg-white/90 px-3.5 py-1 rounded-full border border-ivory-300 shadow-sm hover:bg-white transition-colors">
            Scroll to enter
          </span>
          <ChevronDown className="w-4 h-4 text-gold-600 animate-bounce" />
        </motion.div>
      </div>
    </div>
  );
}

