'use client';

import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import { LazyImg } from '@/components/ui/LazyImage';
import type { MenuDishItem } from '@/data/menuData';
import { formatMenuPrice } from '@/lib/menuOverrides';

interface MenuItemCardProps {
  item: MenuDishItem;
  categoryHours?: string;
  onOpenLightbox: (src: string, title: string) => void;
  className?: string;
}

function CrestFallback({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="w-full h-full relative flex flex-col items-center justify-center overflow-hidden select-none"
      style={{
        background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 60%, #1E293B 100%)',
      }}
    >
      {/* Subtle brushed-gold corner accents */}
      <span className="pointer-events-none absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t border-l border-[#E5C158]/55" />
      <span className="pointer-events-none absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t border-r border-[#E5C158]/55" />
      <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b border-l border-[#E5C158]/55" />
      <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b border-r border-[#E5C158]/55" />

      <div
        className={`${
          compact ? 'w-9 h-9' : 'w-12 h-12'
        } rounded-full border border-[#D4AF37]/60 bg-[#0F172A]/80 flex items-center justify-center shadow-sm`}
      >
        <span
          className={`font-cinzel font-bold text-[#E5C158] ${
            compact ? 'text-xs' : 'text-sm'
          } tracking-wider`}
        >
          PP
        </span>
      </div>
      {!compact && (
        <span className="mt-1.5 text-[9px] uppercase tracking-[0.24em] text-[#E5C158]/85 font-semibold">
          Paramount Place
        </span>
      )}
    </div>
  );
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({
  item,
  categoryHours,
  onOpenLightbox,
  className = '',
}) => {
  // Compare failedUrl === currentUrl directly (never useEffect reset -> zero fallback flash)
  const [failedUrl1, setFailedUrl1] = useState<string | null>(null);
  const [failedUrl2, setFailedUrl2] = useState<string | null>(null);

  const img1 = (item.image || '').trim();
  const img2 = (item.image2 || '').trim();
  const showImg1 = Boolean(img1 && failedUrl1 !== img1);
  const showImg2 = Boolean(img2 && failedUrl2 !== img2);
  const isDual = showImg1 && showImg2;

  const badgeTime = item.timeNote || categoryHours;
  const priceText = formatMenuPrice(item);

  return (
    <article
      className={`self-start bg-white hover:bg-[#FBF5DF]/55 border border-[#E5D8B0] hover:border-[#D4AF37] rounded-2xl overflow-hidden transition-all duration-200 shadow-sm hover:shadow-md ${className}`}
    >
      {/* 3-State Photo Header: Single, Dual 50/50 OR Split, or Navy-Gold Crest Fallback */}
      <div className="relative h-36 sm:h-40 w-full overflow-hidden bg-[#1E293B]">
        {isDual ? (
          <div className="w-full h-full grid grid-cols-2 relative">
            <button
              type="button"
              onClick={() => onOpenLightbox(img1, `${item.name} (Option 1)`)}
              className="w-full h-full overflow-hidden border-r border-[#E5C158]/50 cursor-zoom-in focus:outline-none group"
              aria-label={`View first image of ${item.name}`}
            >
              <LazyImg
                src={img1}
                alt={`${item.name} option 1`}
                shimmerTone="dark"
                referrerPolicy="no-referrer"
                onError={() => setFailedUrl1(img1)}
                className="w-full h-full object-cover group-hover:scale-105"
              />
            </button>
            <button
              type="button"
              onClick={() => onOpenLightbox(img2, `${item.name} (Option 2)`)}
              className="w-full h-full overflow-hidden cursor-zoom-in focus:outline-none group"
              aria-label={`View second image of ${item.name}`}
            >
              <LazyImg
                src={img2}
                alt={`${item.name} option 2`}
                shimmerTone="dark"
                referrerPolicy="no-referrer"
                onError={() => setFailedUrl2(img2)}
                className="w-full h-full object-cover group-hover:scale-105"
              />
            </button>
            <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-[#1E293B]/95 border border-[#E5C158]/70 text-[#E5C158] text-[10px] font-bold uppercase tracking-widest shadow-md">
              OR
            </span>
          </div>
        ) : showImg1 ? (
          <button
            type="button"
            onClick={() => onOpenLightbox(img1, item.name)}
            className="w-full h-full block overflow-hidden cursor-zoom-in focus:outline-none group"
            aria-label={`View image of ${item.name}`}
          >
            <LazyImg
              src={img1}
              alt={item.name}
              shimmerTone="dark"
              referrerPolicy="no-referrer"
              onError={() => setFailedUrl1(img1)}
              className="w-full h-full object-cover group-hover:scale-105"
            />
          </button>
        ) : showImg2 ? (
          <button
            type="button"
            onClick={() => onOpenLightbox(img2, item.name)}
            className="w-full h-full block overflow-hidden cursor-zoom-in focus:outline-none group"
            aria-label={`View image of ${item.name}`}
          >
            <LazyImg
              src={img2}
              alt={item.name}
              shimmerTone="dark"
              referrerPolicy="no-referrer"
              onError={() => setFailedUrl2(img2)}
              className="w-full h-full object-cover group-hover:scale-105"
            />
          </button>
        ) : (
          <CrestFallback />
        )}

        {/* Optional Time Badge (bottom-left of photo) */}
        {badgeTime && (
          <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1E293B]/90 backdrop-blur-sm border border-[#E5C158]/40 text-[10px] font-semibold text-[#E5C158] shadow-xs">
            <Clock className="w-2.5 h-2.5 shrink-0" />
            <span>{badgeTime}</span>
          </span>
        )}
      </div>

      {/* Dynamic Tight Content Body — Never Truncated */}
      <div className="p-4 sm:p-5">
        <h3 className="text-sm sm:text-[15px] font-bold text-[#1E293B] leading-snug break-words whitespace-normal">
          {item.name}
        </h3>

        {item.description && (
          <p className="mt-1.5 text-xs text-[#475569] leading-relaxed break-words whitespace-normal font-normal">
            {item.description}
          </p>
        )}

        {/* Hairline Divider & Price Footer */}
        <div className="mt-3.5 pt-3 border-t border-[#E5D8B0]/80 flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#64748B] font-semibold">
            PRICE
          </span>
          <span className="text-sm sm:text-base font-bold text-[#8E7322] tracking-tight text-right">
            {priceText}
          </span>
        </div>
      </div>
    </article>
  );
};
