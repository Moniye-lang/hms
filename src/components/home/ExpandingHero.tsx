'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { LazyNextImage, LazyImg } from '@/components/ui/LazyImage';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { ArrowUpRight, ChevronDown, Calendar, Star } from 'lucide-react';
import { ROOM_CATEGORY_MEDIA } from '@/lib/roomMedia';

const HERO_SLIDES = [
  {
    id: 'day',
    label: 'Day',
    desktopSrc: '/IMG_0738.JPG',
    mobileSrc: '/IMG_1136.jpg',
    alt: 'Paramount Place by Day — Elewuro, Akobo, Ibadan',
  },
  {
    id: 'night',
    label: 'Night',
    desktopSrc: '/IMG_0836.webp',
    mobileSrc: '/hotel-night-phone-1080x1440.webp',
    alt: 'Paramount Place by Night — Elewuro, Akobo, Ibadan',
  },
];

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
    src: ROOM_CATEGORY_MEDIA.classic.primaryImage,
    title: 'Classic & Deluxe Room',
    top: '13%',
    left: '7%',
    width: 'clamp(115px, 13vw, 195px)',
    speed: -18,
    floatAnim: 'animate-float-slow',
  },
  {
    id: 'fl-2',
    src: ROOM_CATEGORY_MEDIA.executive.primaryImage,
    title: 'Executive Suite',
    top: '11%',
    left: '74%',
    width: 'clamp(125px, 14vw, 210px)',
    speed: -24,
    floatAnim: 'animate-float-gentle',
  },
  {
    id: 'fl-3',
    src: '/IMG_1140.jpg',
    title: 'Paramount Restaurant',
    top: '62%',
    left: '6%',
    width: 'clamp(120px, 13.5vw, 200px)',
    speed: 22,
    floatAnim: 'animate-float-gentle',
  },
  {
    id: 'fl-4',
    src: '/IMG_0796.JPG',
    title: 'Evening Lounge',
    top: '20%',
    left: '44%',
    width: 'clamp(105px, 11vw, 165px)',
    speed: -30,
    floatAnim: 'animate-float-slow',
  },
  {
    id: 'fl-5',
    src: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',
    title: 'Private Fitness Studio',
    top: '68%',
    left: '43%',
    width: 'clamp(110px, 11.5vw, 170px)',
    speed: 26,
    floatAnim: 'animate-float-slow',
  },
  {
    id: 'fl-6',
    src: ROOM_CATEGORY_MEDIA.balcony.primaryImage,
    title: 'Balcony Suite',
    top: '60%',
    left: '76%',
    width: 'clamp(125px, 14vw, 210px)',
    speed: 18,
    floatAnim: 'animate-float-gentle',
  },
];

const Floater = React.memo(
  ({ item, index, progress }: { item: FloaterItem; index: number; progress: any }) => {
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
          <div className="overflow-hidden rounded-xl bg-[#FDF8E7] p-1.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.16)] border border-[#E5D8B0]/90 hover:border-gold-400 transition-all duration-300">
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-ivory-200">
              <LazyNextImage
                src={item.src}
                alt={item.title}
                fill
                sizes="(max-width: 768px) 120px, 16vw"
                className="object-cover group-hover:scale-105"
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
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        setActiveSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
      }
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 20,
    mass: 0.5,
    restDelta: 0.001,
  });

  // 1. Split Wordmark: "paramount" + "place." parts smoothly on scroll
  const titleOpacity = useTransform(smoothProgress, [0, 0.32], [1, 0]);
  const titleXLeft = useTransform(smoothProgress, [0, 0.42], ['0vw', '-48vw']);
  const titleXRight = useTransform(smoothProgress, [0, 0.42], ['0vw', '48vw']);

  // 2. GPU-accelerated Center Expanding Portal (scale instead of width/height prevents layout thrashing)
  const imgScale = useTransform(smoothProgress, [0, 0.48], [0.18, 1]);
  const imgOpacity = useTransform(smoothProgress, [0, 0.04, 0.48], [0, 1, 1]);
  const imgRadius = useTransform(smoothProgress, [0, 0.42], ['24px', '0px']);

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
      className="relative h-[205vh] sm:h-[245vh] w-full max-w-full bg-[#FDF8E7] overflow-x-clip"
    >
      <div className="sticky top-0 h-[100dvh] max-h-[100dvh] w-full max-w-full overflow-hidden flex items-center justify-center bg-[#FDF8E7]">
        {/* Decorative Background: Lightweight Radial Glows, Diamond Pattern, Frame & Watermark */}
        <div className="absolute inset-0 z-[1] pointer-events-none overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 8% 8%, rgba(212,175,55,0.20) 0%, transparent 42%), radial-gradient(circle at 92% 92%, rgba(229,193,88,0.22) 0%, transparent 44%), radial-gradient(ellipse at 50% 42%, rgba(30,41,59,0.06) 0%, transparent 48%)',
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.55]"
            style={{
              backgroundImage:
                'linear-gradient(45deg, rgba(180,138,30,0.10) 1px, transparent 1px), linear-gradient(-45deg, rgba(180,138,30,0.10) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
              maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
              WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
            }}
          />
          <div className="absolute inset-3 sm:inset-6 rounded-2xl border border-[#B48A1E]/30" />
          <div className="absolute inset-5 sm:inset-9 rounded-xl border border-[#B48A1E]/15" />
          <span className="absolute bottom-[6%] left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] sm:text-xs font-semibold uppercase tracking-[0.5em] text-[#8E7322]/70">
            IBADAN · OYO STATE · NIGERIA
          </span>
          <span className="absolute top-[6%] left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] sm:text-xs font-semibold uppercase tracking-[0.5em] text-[#8E7322]/70">
            HOTEL &amp; SUITES
          </span>
        </div>

        {/* Faint Image Backdrop (Mobile & Desktop via <picture> — downloads only active breakpoint) */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          {HERO_SLIDES.map((slide, idx) => (
            <picture
              key={`bg-${slide.id}`}
              className={`absolute inset-0 w-full h-full transition-opacity duration-1000 ease-in-out ${idx === activeSlideIdx ? 'opacity-[0.28]' : 'opacity-0'
                }`}
            >
              <source media="(max-width: 639px)" srcSet={slide.mobileSrc} />
              <LazyImg
                bare
                src={slide.desktopSrc}
                alt={slide.alt}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-fill object-center"
              />
            </picture>
          ))}
          <div className="absolute inset-0 bg-gradient-to-b from-[#FDF8E7]/60 via-[#FDF8E7]/35 to-[#FDF8E7]/80" />
        </div>

        {/* 1. Split Wordmark + Visible Editorial Intro (visible at scroll=0 for both guests & Googlebot snippets) */}
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none overflow-hidden select-none px-4 w-full max-w-full">
          <div className="flex items-baseline justify-center flex-nowrap transform-gpu gap-1.5 sm:gap-4">
            <motion.span
              aria-hidden="true"
              style={{ opacity: titleOpacity, x: titleXLeft }}
              className="select-none font-serif text-[7vw] sm:text-[7.5vw] font-bold uppercase leading-[0.9] tracking-[0.02em] text-navy-950 whitespace-nowrap will-change-transform"
            >
              PARAMOUNT
            </motion.span>
            <motion.span
              aria-hidden="true"
              style={{ opacity: titleOpacity, x: titleXRight }}
              className="select-none font-serif text-[7vw] sm:text-[7.5vw] font-medium italic uppercase leading-[0.9] tracking-[0.02em] text-gold-600 relative flex items-baseline whitespace-nowrap will-change-transform"
            >
              PLACE
              <span className="inline-block w-2.5 h-2.5 sm:w-4 sm:h-4 rounded-full bg-gold-500 ml-1 sm:ml-2 align-baseline" />
            </motion.span>
          </div>
          <motion.p
            style={{ opacity: titleOpacity }}
            className="mt-3 sm:mt-4 max-w-xl text-center text-[11px] sm:text-xs font-medium tracking-[0.14em] text-[#334155]/90 px-4"
          >
            Hotel &amp; Suites in Elewuro, Akobo, Ibadan &mdash; modern rooms, courtyard swimming pool, restaurant, evening lounge, gym &amp; 24/7 power.
          </motion.p>
          <span className="sr-only">Paramount Place Hotel &amp; Suites — Elewuro, Akobo, Ibadan, Oyo State, Nigeria</span>
        </div>

        {/* 2. Floating Hospitality Cards */}
        <div className="absolute inset-0 z-15 pointer-events-none overflow-hidden">
          {FLOATERS.map((item, i) => (
            <Floater key={item.id} item={item} index={i} progress={smoothProgress} />
          ))}
        </div>

        {/* 3. Expanding Center Day & Night Carousel Portal (GPU-accelerated scale) */}
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none overflow-hidden w-full max-w-full">
          <motion.div
            style={{
              scale: imgScale,
              opacity: imgOpacity,
              borderRadius: imgRadius,
            }}
            className="relative w-full h-full overflow-hidden shadow-[0_30px_90px_-20px_rgba(30,41,59,0.35)] max-w-full transform-gpu will-change-transform bg-[#1E293B]"
          >
            {HERO_SLIDES.map((slide, idx) => (
              <picture
                key={slide.id}
                className={`absolute inset-0 w-full h-full transition-opacity duration-1000 ease-in-out ${idx === activeSlideIdx ? 'opacity-100' : 'opacity-0'
                  }`}
              >
                <source media="(max-width: 639px)" srcSet={slide.mobileSrc} />
                <LazyImg
                  bare
                  src={slide.desktopSrc}
                  alt={slide.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-fill object-center"
                />
              </picture>
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />
            <motion.div
              style={{ opacity: overlayOpacity }}
              className="absolute inset-0 bg-[#1E293B] will-change-transform"
            />
          </motion.div>
        </div>

        {/* 4. Revealed Editorial Headline */}
        <motion.div
          style={{ opacity: headOpacity, y: headY }}
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-4 sm:px-6 text-center max-w-full overflow-hidden transform-gpu will-change-transform"
        >
          <div className="space-y-4 sm:space-y-5 max-w-3xl mx-auto pointer-events-auto py-4">
            <div className="flex flex-col items-center gap-2.5">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#1E293B]/85 text-[#E5C158] border border-gold-400/35 rounded-full text-[11px] font-sans font-semibold uppercase tracking-[0.2em] backdrop-blur-md">
                <span>Elewuro, Akobo, Ibadan · Oyo State</span>
              </div>
              <div className="flex items-center justify-center gap-1.5" aria-label="4-Star Hotel">
                {[0, 1, 2, 3].map((i) => (
                  <Star
                    key={i}
                    className="w-4 h-4 sm:w-5 sm:h-5 fill-[#E5C158] text-[#E5C158] drop-shadow"
                  />
                ))}
              </div>
            </div>

            <h1 className="font-cinzel text-3xl sm:text-7xl md:text-8xl font-bold uppercase tracking-[0.04em] sm:tracking-[0.08em] text-[#E5C158] leading-[1.04] drop-shadow-xl">
              Paramount
              <span className="mt-2 flex items-center justify-center gap-3 sm:gap-4 text-base sm:text-3xl md:text-4xl tracking-[0.25em] sm:tracking-[0.35em] text-white/95 font-semibold">
                <span className="h-[1px] w-6 sm:w-16 bg-[#E5C158]/80" />
                Place
                <span className="h-[1px] w-6 sm:w-16 bg-[#E5D8B0]/80" />
              </span>
            </h1>

            <p className="font-sans text-ivory-100/90 text-sm sm:text-base md:text-lg max-w-xl mx-auto font-light leading-relaxed">
              A quiet new sanctuary of modern hospitality — curated rooms and suites, poolside dining, lounge, and fitness studio.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 w-full max-w-xs sm:max-w-none mx-auto">
              <Link
                href="/booking"
                className="w-full sm:w-auto px-7 py-3.5 bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs uppercase tracking-[0.18em] font-bold rounded-lg transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95"
              >
                <Calendar className="w-4 h-4" />
                <span>Reserve Your Stay</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                href="/rooms"
                className="w-full sm:w-auto px-6 py-3.5 bg-white/10 hover:bg-white text-white hover:text-navy-950 border border-white/35 text-xs uppercase tracking-[0.18em] font-semibold rounded-lg transition-all backdrop-blur-md active:scale-95 text-center"
              >
                <span>Explore Rooms &amp; Suites</span>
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
          <span className="font-sans text-[10px] uppercase tracking-[0.26em] font-semibold text-navy-900 bg-white/90 px-3.5 py-1 rounded-full border border-[#E5D8B0] shadow-sm hover:bg-white transition-colors">
            Scroll to enter
          </span>
          <ChevronDown className="w-4 h-4 text-gold-600 animate-bounce" />
        </motion.div>
      </div>
    </div>
  );
}

