'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, ChevronLeft, ChevronRight, ArrowRight, Sparkles } from 'lucide-react';

type GalleryCategory =
  | 'All'
  | 'Rooms & Apartments'
  | 'Pool & Grounds'
  | 'Restaurant'
  | 'Lounge'
  | 'Fitness Studio';

interface GalleryItem {
  id: string;
  title: string;
  category: Exclude<GalleryCategory, 'All'>;
  src: string;
  spanClass: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-01',
    title: 'Courtyard Infinity Pool & Sun Deck',
    category: 'Pool & Grounds',
    src: '/images/hero-hotel.jpg',
    spanClass: 'md:col-span-2 md:row-span-2',
  },
  {
    id: 'gal-02',
    title: 'Room 204 — Grand Luxury Suite',
    category: 'Rooms & Apartments',
    src: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-03',
    title: 'Evening Lounge & Craft Cocktails',
    category: 'Lounge',
    src: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-04',
    title: 'Room 101 — Quiet Courtyard Deluxe',
    category: 'Rooms & Apartments',
    src: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-05',
    title: 'The Paramount Main Dining Room',
    category: 'Restaurant',
    src: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-06',
    title: 'Executive Suite Living Salon',
    category: 'Rooms & Apartments',
    src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-07',
    title: 'Paramount Special — Flame-Grilled Suya & Grill',
    category: 'Restaurant',
    src: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-08',
    title: 'Private Fitness Studio',
    category: 'Fitness Studio',
    src: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-2',
  },
  {
    id: 'gal-09',
    title: 'Apartment 3 — Two-Bedroom Residence',
    category: 'Rooms & Apartments',
    src: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
    spanClass: 'md:col-span-2 md:row-span-2',
  },
  {
    id: 'gal-10',
    title: 'Whole Charcoal-Grilled Fish',
    category: 'Restaurant',
    src: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-11',
    title: 'Apartment 1 — Living & Dining Terrace',
    category: 'Rooms & Apartments',
    src: 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-12',
    title: 'Signature Lounge Mixology',
    category: 'Lounge',
    src: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-13',
    title: 'Garden Wing Patio Room',
    category: 'Rooms & Apartments',
    src: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-14',
    title: 'Poolside Dusk Reflection',
    category: 'Pool & Grounds',
    src: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-15',
    title: 'Twin-Queen Guest Room',
    category: 'Rooms & Apartments',
    src: 'https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-16',
    title: 'Smoky Asun & Pepper Grill',
    category: 'Restaurant',
    src: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
  {
    id: 'gal-17',
    title: 'Calm Morning Courtyard Light',
    category: 'Pool & Grounds',
    src: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-2 md:row-span-1',
  },
  {
    id: 'gal-18',
    title: 'Evening Lounge Booths',
    category: 'Lounge',
    src: 'https://images.unsplash.com/photo-1572116469696-31de0f17cc34?auto=format&fit=crop&w=1000&q=80',
    spanClass: 'md:col-span-1 md:row-span-1',
  },
];

const CATEGORIES: GalleryCategory[] = [
  'All',
  'Rooms & Apartments',
  'Pool & Grounds',
  'Restaurant',
  'Lounge',
  'Fitness Studio',
];

export default function GalleryPage() {
  const [selectedCategory, setSelectedCategory] = useState<GalleryCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredItems =
    selectedCategory === 'All'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === selectedCategory);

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
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gold-100/80 text-gold-800 border border-gold-300 text-[11px] font-semibold uppercase tracking-[0.18em]">
          <Sparkles className="w-3.5 h-3.5 text-gold-600" />
          Paramount Place · Ibadan
        </span>
        <h1 className="text-3xl sm:text-5xl font-bold text-charcoal-900 tracking-tight">
          Spaces &amp; Atmosphere
        </h1>
        <p className="text-sm text-charcoal-600 font-light leading-relaxed">
          A closer look at our 14 rooms, 3 private apartments, courtyard pool, restaurant, evening lounge, and fitness studio in Oyo State.
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center justify-center gap-2 flex-wrap mb-10">
        {CATEGORIES.map((category) => {
          const isActive = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => {
                setSelectedCategory(category);
                setLightboxIndex(null);
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-navy-950 text-ivory-50 shadow-sm'
                  : 'bg-white text-charcoal-700 border border-ivory-300 hover:bg-[#F4F1EA]'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Dense Editorial Bento Gallery Grid (Zero Unnecessary Gaps) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 auto-rows-[210px] sm:auto-rows-[220px] grid-flow-dense gap-4">
        {filteredItems.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLightboxIndex(idx)}
            className={`group relative overflow-hidden rounded-2xl border border-ivory-300 bg-[#F4F1EA] text-left focus:outline-none focus:ring-2 focus:ring-gold-500 ${
              selectedCategory === 'All' ? item.spanClass : 'md:col-span-1 md:row-span-1'
            }`}
          >
            <Image
              src={item.src}
              alt={item.title}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/75 via-navy-950/10 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
            <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5">
              <span className="text-[10px] uppercase tracking-[0.16em] text-gold-300 font-semibold block">
                {item.category}
              </span>
              <h2 className="text-sm sm:text-base font-bold text-white mt-0.5 leading-snug">
                {item.title}
              </h2>
            </div>
          </button>
        ))}
      </div>

      {/* Bottom CTA */}
      <div className="mt-14 text-center">
        <Link
          href="/booking"
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-navy-950 hover:bg-navy-900 text-ivory-50 text-xs font-semibold uppercase tracking-[0.16em] transition-all shadow-sm"
        >
          <span>Reserve Your Stay</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Lightbox Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-ivory-300"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-navy-950/80 text-white hover:bg-navy-950 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative aspect-[16/10] w-full bg-navy-950">
              <Image
                src={activeItem.src}
                alt={activeItem.title}
                fill
                sizes="100vw"
                className="object-cover"
              />
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-4 bg-white">
              <div>
                <span className="text-[11px] uppercase tracking-[0.16em] text-gold-700 font-semibold block">
                  {activeItem.category}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-charcoal-900">
                  {activeItem.title}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous image"
                  className="w-9 h-9 rounded-full border border-ivory-400 hover:bg-navy-950 hover:text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next image"
                  className="w-9 h-9 rounded-full border border-ivory-400 hover:bg-navy-950 hover:text-white flex items-center justify-center transition-colors"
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
