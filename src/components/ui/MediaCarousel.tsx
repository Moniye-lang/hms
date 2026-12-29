'use client';

import React, { useState, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LazyImg } from '@/components/ui/LazyImage';

export interface MediaSlide {
  src: string;
  type?: 'image' | 'video';
  alt?: string;
  poster?: string;
}

const VIDEO_EXT_RE = /\.(mp4|mov|webm|ogg|m4v)(\?.*)?$/i;

export function isVideoSrc(src: string, explicitType?: 'image' | 'video'): boolean {
  if (explicitType) return explicitType === 'video';
  return VIDEO_EXT_RE.test(src);
}

interface MediaCarouselProps {
  slides: MediaSlide[];
  className?: string;
  aspectClassName?: string;
  overlayTopLeft?: React.ReactNode;
  overlayTopRight?: React.ReactNode;
  overlayBottom?: React.ReactNode;
  showCounter?: boolean;
}

export const MediaCarousel: React.FC<MediaCarouselProps> = ({
  slides,
  className = '',
  aspectClassName = 'aspect-[16/10]',
  overlayTopLeft,
  overlayTopRight,
  overlayBottom,
  showCounter = true,
}) => {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const safeSlides = slides.length > 0 ? slides : [{ src: '/images/hero-hotel.jpg', type: 'image' as const, alt: 'Paramount Place' }];
  const currentIndex = index >= safeSlides.length ? 0 : index;
  const activeSlide = safeSlides[currentIndex];
  const isVideo = isVideoSrc(activeSlide.src, activeSlide.type);
  const hasMultiple = safeSlides.length > 1;

  const goPrev = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIndex((prev) => (prev - 1 + safeSlides.length) % safeSlides.length);
  };

  const goNext = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIndex((prev) => (prev + 1) % safeSlides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || !hasMultiple) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) {
      if (delta > 0) {
        setIndex((prev) => (prev + 1) % safeSlides.length);
      } else {
        setIndex((prev) => (prev - 1 + safeSlides.length) % safeSlides.length);
      }
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative w-full ${aspectClassName} bg-[#1E293B] overflow-hidden group select-none ${className}`}
    >
      {/* Active Slide: Image or Video */}
      {isVideo ? (
        <video
          key={activeSlide.src}
          poster={activeSlide.poster}
          controls
          playsInline
          preload="metadata"
          onClick={(e) => e.stopPropagation()}
          className="w-full h-full object-contain bg-black"
        >
          <source src={activeSlide.src} type="video/mp4" />
        </video>
      ) : (
        <LazyImg
          key={activeSlide.src}
          src={activeSlide.src}
          alt={activeSlide.alt || 'Suite media'}
          shimmerTone="dark"
          className="w-full h-full object-cover group-hover:scale-105"
        />
      )}

      {/* Optional Overlays */}
      {overlayTopLeft && (
        <div className="absolute top-3 left-3 z-10 pointer-events-none">{overlayTopLeft}</div>
      )}

      {overlayTopRight && (
        <div className="absolute top-3 right-3 z-10 pointer-events-none">{overlayTopRight}</div>
      )}

      {/* Slide Counter / Video Pill */}
      {showCounter && hasMultiple && !overlayTopRight && (
        <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-[#1E293B]/80 backdrop-blur-sm text-[#FDF8E7] text-[11px] font-semibold border border-white/15 pointer-events-none">
          {isVideo ? '▶ Video' : `${currentIndex + 1} / ${safeSlides.length}`}
        </div>
      )}

      {/* Prev / Next Arrows (44x44px minimum mobile tap area) */}
      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[#1E293B]/80 hover:bg-[#1E293B] text-[#FDF8E7] border border-white/25 flex items-center justify-center shadow-md transition-all opacity-95 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[#1E293B]/80 hover:bg-[#1E293B] text-[#FDF8E7] border border-white/25 flex items-center justify-center shadow-md transition-all opacity-95 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </>
      )}

      {/* Bottom Overlay + Slide Dots */}
      {overlayBottom && !isVideo && (
        <div className="absolute bottom-11 left-3 right-3 z-10 pointer-events-none">
          {overlayBottom}
        </div>
      )}

      {hasMultiple && (
        <div
          className={`absolute ${isVideo ? 'top-2.5 left-1/2 -translate-x-1/2' : 'bottom-2 left-1/2 -translate-x-1/2'} z-20 flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#1E293B]/75 backdrop-blur-sm border border-white/15`}
        >
          {safeSlides.map((slide, idx) => {
            const slideIsVideo = isVideoSrc(slide.src, slide.type);
            const active = idx === currentIndex;
            return (
              <button
                key={`${slide.src}-${idx}`}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIndex(idx);
                }}
                aria-label={`Go to ${slideIsVideo ? 'video' : 'image'} slide ${idx + 1}`}
                className="min-w-[26px] min-h-[28px] flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`transition-all flex items-center justify-center ${
                    slideIsVideo
                      ? active
                        ? 'px-1.5 h-4 rounded-full bg-[#E5C158] text-[#1E293B] text-[9px] font-bold'
                        : 'px-1.5 h-4 rounded-full bg-white/25 hover:bg-white/50 text-white text-[9px] font-bold'
                      : active
                        ? 'w-4 h-1.5 rounded-full bg-[#E5C158]'
                        : 'w-1.5 h-1.5 rounded-full bg-white/55 hover:bg-white/85'
                  }`}
                >
                  {slideIsVideo ? '▶' : null}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
