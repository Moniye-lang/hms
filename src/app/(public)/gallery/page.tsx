'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { LazyImg, LazyNextImage } from '@/components/ui/LazyImage';
import { X, ChevronLeft, ChevronRight, ArrowRight, Sparkles } from 'lucide-react';

type GalleryCategory =
  | 'All'
  | 'Rooms & Suites'
  | 'Pool & Grounds'
  | 'Restaurant'
  | 'Lounge'
  | 'Fitness Studio';

interface GalleryItem {
  id: string;
  title: string;
  category: Exclude<GalleryCategory, 'All'>;
  src?: string;
  videoSrc?: string;
  poster?: string;
  spanClass: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-vid-01',
    title: 'Balcony Suite Walkthrough',
    category: 'Rooms & Suites',
    videoSrc:
      'https://res.cloudinary.com/o9jvbaut/video/upload/f_mp4,vc_h264,ac_aac,q_auto,w_720/v1798541773/IMG_0383.mp4',
    poster:
      'https://res.cloudinary.com/o9jvbaut/video/upload/so_1,f_jpg,q_auto,w_800/v1798541773/IMG_0383.jpg',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-vid-02',
    title: 'Classic & Deluxe Room Walkthrough',
    category: 'Rooms & Suites',
    videoSrc:
      'https://res.cloudinary.com/o9jvbaut/video/upload/f_mp4,vc_h264,ac_aac,q_auto,w_720/v1798536219/IMG_0681.mp4',
    poster:
      'https://res.cloudinary.com/o9jvbaut/video/upload/so_50p,f_jpg,q_auto,w_800/v1798536219/IMG_0681.jpg',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-vid-03',
    title: 'Open-Air Terrace & Lounge Ambience',
    category: 'Lounge',
    videoSrc:
      'https://res.cloudinary.com/o9jvbaut/video/upload/f_mp4,vc_h264,ac_aac,q_auto,w_720/v1798536288/IMG_0803.mp4',
    poster:
      'https://res.cloudinary.com/o9jvbaut/video/upload/so_50p,f_jpg,q_auto,w_800/v1798536288/IMG_0803.jpg',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-vid-04',
    title: 'Illuminated Marble Staircase & Interior',
    category: 'Pool & Grounds',
    videoSrc:
      'https://res.cloudinary.com/o9jvbaut/video/upload/f_mp4,vc_h264,ac_aac,q_auto,w_720/v1798536284/IMG_0657.mp4',
    poster:
      'https://res.cloudinary.com/o9jvbaut/video/upload/so_1,f_jpg,q_auto,w_800/v1798536284/IMG_0657.jpg',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-38',
    title: 'Paramount Place — Illuminated Entrance Sign',
    category: 'Pool & Grounds',
    src: '/IMG_6348.jpg',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-39',
    title: 'Illuminated Courtyard Pool & Lounge Deck',
    category: 'Pool & Grounds',
    src: '\IMG_1185_no_shadow.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-40',
    title: 'Paramount Dining Hall & Table Settings',
    category: 'Restaurant',
    src: '/IMG_1252.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-41',
    title: 'Evening Lounge & Bar Interior',
    category: 'Lounge',
    src: '/IMG_1245.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-42',
    title: 'Evening Poolside Waterfall & Terrace',
    category: 'Pool & Grounds',
    src: '/IMG_1255.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-01',
    title: 'Evening Illuminated Courtyard Pool',
    category: 'Pool & Grounds',
    src: '/IMG_1232.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-02',
    title: 'Balcony Suite — Courtyard View',
    category: 'Rooms & Suites',
    src: '/IMG_1221_smoothed_v3.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-03',
    title: 'The Paramount Main Dining Room',
    category: 'Restaurant',
    src: '/IMG_1140.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-04',
    title: 'Open-Air Rooftop Terrace Lounge',
    category: 'Lounge',
    src: '/IMG_1240.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-05',
    title: 'Classic & Deluxe Room — Restful King Suite',
    category: 'Rooms & Suites',
    src: '/Smoothly Made Hotel Room Bed.png',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-06',
    title: 'Executive Suite — Room 101',
    category: 'Rooms & Suites',
    src: '/IMG_6330_edited.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-07',
    title: 'Paramount Bar & Evening Lounge',
    category: 'Lounge',
    src: '/IMG_1234.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-08',
    title: 'Balcony Suite Living Space & Smart TV',
    category: 'Rooms & Suites',
    src: '/IMG_1209.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-09',
    title: 'Paramount Dining Room & Counter',
    category: 'Restaurant',
    src: '/IMG_1144.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-10',
    title: 'VIP Lounge Seating & Booths',
    category: 'Lounge',
    src: '/IMG_1152.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-11',
    title: 'Courtyard Infinity Pool & Sun Deck',
    category: 'Pool & Grounds',
    src: '/IMG_0743.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-12',
    title: 'Curated Wines & Spirits Bar',
    category: 'Lounge',
    src: '/IMG_1153.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-13',
    title: 'Private Fitness Studio',
    category: 'Fitness Studio',
    src: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-14',
    title: 'Marble Dining Table Setting',
    category: 'Restaurant',
    src: '/IMG_1149.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-15',
    title: 'Main Bar Counter & Lounge Floor',
    category: 'Lounge',
    src: '/IMG_1242.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-16',
    title: 'Classic & Deluxe Room Interior',
    category: 'Rooms & Suites',
    src: '/IMG_1193.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-17',
    title: '24/7 Solar Power Array & Grounds',
    category: 'Pool & Grounds',
    src: '/IMG_1237.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-18',
    title: 'Evening Lounge & Craft Cocktails',
    category: 'Lounge',
    src: '/IMG_0796.JPG',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-19',
    title: 'Candlelit Dining Table Setting',
    category: 'Restaurant',
    src: '/IMG_0783.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-20',
    title: 'Calm Morning Courtyard Light',
    category: 'Pool & Grounds',
    src: '/IMG_0714.JPG',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-21',
    title: 'Executive Suite Lounge',
    category: 'Rooms & Suites',
    src: '/IMG_6343.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-22',
    title: 'Whole Charcoal-Grilled Fish',
    category: 'Restaurant',
    src: '/IMG_0717.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-23',
    title: 'Courtyard Poolside Loungers',
    category: 'Pool & Grounds',
    src: '/IMG_1150.JPG',
    spanClass: 'md:col-span-2 md:row-span-2',
  },
  {
    id: 'gal-24',
    title: 'Signature Lounge Mixology',
    category: 'Lounge',
    src: '/IMG_0760.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-25',
    title: 'Executive Suite Bedroom',
    category: 'Rooms & Suites',
    src: '/IMG_6335_smoothed_v2.jpg',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-26',
    title: 'Smoky Asun & Pepper Grill',
    category: 'Restaurant',
    src: '/IMG_0752.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-27',
    title: 'Evening Lounge Booths',
    category: 'Lounge',
    src: '/IMG_0727.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-28',
    title: 'Suite Courtyard View',
    category: 'Rooms & Suites',
    src: '/IMG_0680.JPG',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-29',
    title: 'Charcoal-Grilled Chicken BBQ',
    category: 'Restaurant',
    src: '/IMG_0662.JPG',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-30',
    title: 'Paramount Place Reception & Front Desk',
    category: 'Pool & Grounds',
    src: '/IMG_0654.JPG',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-31',
    title: 'Spice-Rubbed Fish BBQ',
    category: 'Restaurant',
    src: '/IMG_0669.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-32',
    title: 'Freshly Rolled Chicken Shawarma',
    category: 'Restaurant',
    src: '/IMG_0661.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-33',
    title: 'Balcony Suite Courtyard View',
    category: 'Rooms & Suites',
    src: '/IMG_0699.JPG',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-34',
    title: 'Paramount Place Grounds View',
    category: 'Pool & Grounds',
    src: '/IMG_0682.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-35',
    title: 'Suite Bath & Stone Vanity',
    category: 'Rooms & Suites',
    src: '/IMG_0749.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-36',
    title: 'Intimate Lounge Corner',
    category: 'Lounge',
    src: '/IMG_0668.JPG',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-37',
    title: 'Garden Wing Architecture',
    category: 'Pool & Grounds',
    src: '/IMG_0738.JPG',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-38',
    title: 'Garden Wing Architecture',
    category: 'Pool & Grounds',
    src: '/IMG_0738.JPG',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-39',
    title: 'Garden Wing Architecture',
    category: 'Pool & Grounds',
    src: '\IMG_1148.jpg',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
];

const CATEGORIES: GalleryCategory[] = [
  'All',
  'Rooms & Suites',
  'Pool & Grounds',
  'Restaurant',
  'Lounge',
  'Fitness Studio',
];

const PAGE_SIZE = 8;

function disperseMedia(items: GalleryItem[]): GalleryItem[] {
  const photos = items.filter((item) => !item.videoSrc);
  const videos = items.filter((item) => Boolean(item.videoSrc));
  if (photos.length === 0 || videos.length === 0) return items;

  const result: GalleryItem[] = [];
  const step = Math.max(2, Math.floor(photos.length / videos.length));
  let vIdx = 0;

  for (let i = 0; i < photos.length; i++) {
    result.push(photos[i]);
    if ((i + 1) % step === 0 && vIdx < videos.length) {
      result.push(videos[vIdx++]);
    }
  }
  while (vIdx < videos.length) {
    result.push(videos[vIdx++]);
  }
  return result;
}

export default function GalleryPage() {
  const [selectedCategory, setSelectedCategory] = useState<GalleryCategory>('All');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const rawFiltered =
    selectedCategory === 'All'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === selectedCategory);

  const filteredItems = disperseMedia(rawFiltered);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredItems.length - visibleCount);

  const activeItem = lightboxIndex !== null ? filteredItems[lightboxIndex] : null;

  const handlePrev = () => {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex - 1 + filteredItems.length) % filteredItems.length);
  };

  const handleNext = () => {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex + 1) % filteredItems.length);
  };

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="mb-10 text-center max-w-2xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
          Spaces &amp; Atmosphere
        </h1>
        <p className="text-sm text-[#334155] font-light leading-relaxed">
          A closer look at our curated rooms and suites, courtyard pool, restaurant, evening lounge, and fitness studio in Oyo State.
        </p>
      </div>

      {/* Category Filter Pills */}
      {/* Sticky Pill-Filter Bar */}
      <div className="sticky top-20 z-30 bg-[#FDF8E7]/90 backdrop-blur-md py-3 mb-8 border-y border-[#E5D8B0]/60">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {CATEGORIES.map((category) => {
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSelectedCategory(category);
                  setVisibleCount(PAGE_SIZE);
                  setLightboxIndex(null);
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${isActive
                  ? 'bg-[#1E293B] text-[#FDF8E7] shadow-sm'
                  : 'bg-white text-[#1E293B] border border-[#E5D8B0] hover:bg-[#FBF5DF]'
                  }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fast Paginated Gallery Grid (8 items per load, native async image decoding, on-demand video) */}
      <div className="group/grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 auto-rows-[210px] sm:auto-rows-[230px] grid-flow-dense gap-5">
        {visibleItems.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLightboxIndex(idx)}
            className={`group relative overflow-hidden rounded-2xl border border-[#E5D8B0] bg-[#1E293B] text-left focus:outline-none focus:ring-2 focus:ring-gold-500 transition-opacity duration-200 cursor-pointer ${selectedCategory === 'All' ? item.spanClass : 'md:col-span-1 md:row-span-1'
              }`}
          >
            {item.videoSrc ? (
              <div className="relative w-full h-full bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#1E293B] flex flex-col items-center justify-center p-5 text-center gap-3 overflow-hidden">
                {item.poster && (
                  <>
                    <LazyImg
                      src={item.poster}
                      alt={item.title}
                      shimmerTone="dark"
                      wrapperClassName="absolute inset-0 block w-full h-full overflow-hidden"
                      className="w-full h-full object-cover group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/35 to-[#0F172A]/25" />
                  </>
                )}
                <div className="relative z-10 w-12 h-12 rounded-full bg-[#1E293B]/75 backdrop-blur-sm border border-[#E5C158]/80 text-[#E5C158] flex items-center justify-center text-base pl-0.5 transition-transform duration-300 group-hover:scale-110 group-hover:bg-[#D4AF37] group-hover:text-[#1E293B] shadow-lg">
                  ▶
                </div>
                <div className="relative z-10 space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#0F172A]/75 text-[10px] uppercase tracking-[0.16em] text-[#E5C158] font-semibold">
                    {item.category}
                  </span>
                  <h2 className="text-sm font-bold text-white leading-snug line-clamp-2 drop-shadow-xs">
                    {item.title}
                  </h2>
                  <p className="text-[11px] text-[#FDF8E7]/85">Tap to play video</p>
                </div>
              </div>
            ) : item.src ? (
              <>
                <LazyImg
                  src={item.src}
                  alt={item.title}
                  shimmerTone="warm"
                  className="w-full h-full object-cover group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1E293B]/80 via-[#1E293B]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1E293B]/80 text-[10px] uppercase tracking-[0.16em] text-[#E5C158] font-semibold">
                    {item.category}
                  </span>
                  <h2 className="text-sm sm:text-base font-bold text-white mt-1.5 leading-snug">
                    {item.title}
                  </h2>
                </div>
              </>
            ) : null}

            {item.videoSrc && (
              <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 text-[#E5C158] text-[10px] font-bold uppercase tracking-wider border border-[#E5C158]/30">
                <span>▶</span>
                <span>Video</span>
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Load More Button */}
      {remainingCount > 0 && (
        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FBF5DF] hover:bg-[#1E293B] text-[#1E293B] hover:text-[#FDF8E7] border border-[#E5D8B0] text-xs font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer"
          >
            <span>Load More ({remainingCount} remaining)</span>
          </button>
        </div>
      )}

      {/* Bottom CTA */}
      <div className="mt-14 text-center">
        <Link
          href="/booking"
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#1E293B] hover:bg-navy-900 text-ivory-50 text-xs font-semibold uppercase tracking-[0.16em] transition-all shadow-sm"
        >
          <span>Reserve Your Stay</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Lightbox Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-[#1E293B]/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#E5D8B0]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-[#1E293B]/80 text-white hover:bg-[#1E293B] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            {activeItem.videoSrc ? (
              <div className="relative w-full bg-black flex items-center justify-center max-h-[75vh]">
                <video
                  key={activeItem.videoSrc}
                  poster={activeItem.poster}
                  controls
                  autoPlay
                  playsInline
                  preload="auto"
                  className="max-w-full max-h-[75vh] w-auto h-auto object-contain bg-black"
                >
                  <source src={activeItem.videoSrc} type="video/mp4" />
                </video>
              </div>
            ) : (
              <div className="relative aspect-[16/10] w-full bg-[#1E293B]">
                {activeItem.src ? (
                  <LazyNextImage
                    src={activeItem.src}
                    alt={activeItem.title}
                    fill
                    sizes="100vw"
                    shimmerTone="dark"
                    unoptimized={activeItem.src.startsWith('/')}
                    className="object-contain"
                  />
                ) : null}
              </div>
            )}

            <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-white">
              <div>
                <span className="text-[11px] uppercase tracking-[0.16em] text-gold-700 font-semibold block">
                  {activeItem.category}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-[#1E293B]">
                  {activeItem.title}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  href={
                    activeItem.category === 'Restaurant' || activeItem.category === 'Lounge'
                      ? '/dining'
                      : '/booking'
                  }
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#C49E2A] text-[#1E293B] text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  {activeItem.category === 'Restaurant' || activeItem.category === 'Lounge'
                    ? 'View Menu'
                    : 'Book This Suite'}
                </Link>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous image"
                  className="w-9 h-9 rounded-full border border-[#E5D8B0] hover:bg-[#1E293B] hover:text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next image"
                  className="w-9 h-9 rounded-full border border-[#E5D8B0] hover:bg-[#1E293B] hover:text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
