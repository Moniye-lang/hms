'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { Card, CardContent } from '@/components/ui/Card';
import { PricingSection } from '@/components/home/PricingSection';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { MediaCarousel, type MediaSlide } from '@/components/ui/MediaCarousel';
import { ArrowRight, Eye } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import type { RoomCategory } from '@/store/types';

interface SuiteCategoryCard {
  id: string;
  label: string;
  name: string;
  storeCategory: RoomCategory;
  fallbackRoomId: string;
  dimensions: string;
  bedConfiguration: string;
  capacity: number;
  originalRate: number;
  nightlyRate: number;
  description: string;
  amenities: string[];
  media: MediaSlide[];
}

const SUITE_CATEGORIES: SuiteCategoryCard[] = [
  {
    id: 'classic',
    label: 'Classic',
    name: 'Classic Room',
    storeCategory: 'Standard Deluxe',
    fallbackRoomId: 'room-101',
    dimensions: '32 sqm · Courtyard View',
    bedConfiguration: '1 King Bed',
    capacity: 2,
    originalRate: 45000,
    nightlyRate: 40500,
    description:
      'Calm limestone tones, handcrafted Nigerian Iroko millwork, blackout drapery, and a dedicated workspace for restful solo or couple stays.',
    amenities: ['24/7 Power', 'Free Wi-Fi & Streaming', 'Complimentary Breakfast', 'Free Swimming'],
    media: [
      { src: '/IMG_0674.JPG', alt: 'Classic Room' },
      { src: '/IMG_0665.JPG', alt: 'Classic Room Interior' },
      { src: '/IMG_0680.JPG', alt: 'Courtyard Pool View' },
      { src: '/IMG_0682.JPG', alt: 'Paramount Place Grounds' },
      { src: '/IMG_0681.MOV', type: 'video', poster: '/IMG_0674.JPG', alt: 'Classic Room Video Tour' },
    ],
  },
  {
    id: 'deluxe',
    label: 'Deluxe',
    name: 'Deluxe Room',
    storeCategory: 'Standard Deluxe',
    fallbackRoomId: 'room-107',
    dimensions: '40 sqm · Workstation',
    bedConfiguration: '1 King Bed',
    capacity: 2,
    originalRate: 55000,
    nightlyRate: 49500,
    description:
      'Spacious layout with handcrafted Iroko finishes, rainfall shower, smart TV, and priority poolside dining service.',
    amenities: ['Expanded Space', 'Free Wi-Fi & Streaming', 'Complimentary Breakfast', 'Free Laundry'],
    media: [
      { src: '/IMG_0812.JPG', alt: 'Deluxe Room' },
      { src: '/bth.png', alt: 'Deluxe Room Interior' },
      { src: '/IMG_0813.JPG', alt: 'Deluxe Room Detail' },
      { src: '/IMG_0682.JPG', alt: 'Courtyard Pool View' },
      { src: '/IMG_0374.mov', type: 'video', poster: '/IMG_0812.JPG', alt: 'Deluxe Room Video Tour' },
    ],
  },
  {
    id: 'executive',
    label: 'Executive Suite',
    name: 'Executive Suite',
    storeCategory: 'Executive Suite',
    fallbackRoomId: 'room-201',
    dimensions: '52 sqm · Private Lounge Area',
    bedConfiguration: '1 California King',
    capacity: 3,
    originalRate: 65000,
    nightlyRate: 58500,
    description:
      'Generous living space with private lounge seating, smart OLED TV, and complimentary morning breakfast.',
    amenities: ['Private Lounge', 'Smart OLED TV', 'Complimentary Breakfast', 'Free Swimming'],
    media: [
      { src: '/IMG_0777.JPG', alt: 'Executive Suite' },
      { src: '/IMG_0764.JPG', alt: 'Executive Suite Lounge' },
      { src: '/IMG_0776.JPG', alt: 'Executive Suite Detail' },
      { src: '/IMG_0714.JPG', alt: 'Courtyard Pool View' },
      { src: '/IMG_0356.mov', type: 'video', poster: '/IMG_0777.JPG', alt: 'Executive Suite Video Tour' },
    ],
  },
  {
    id: 'balcony',
    label: 'Balcony Suite',
    name: 'Balcony Suite',
    storeCategory: 'Grand Luxury Suite',
    fallbackRoomId: 'room-204',
    dimensions: '64 sqm · Balcony View',
    bedConfiguration: '1 Super King Bed',
    capacity: 4,
    originalRate: 70000,
    nightlyRate: 63000,
    description:
      'Our signature suite featuring a private outdoor balcony with serene balcony views, soaking tub, and priority early check-in.',
    amenities: ['Balcony View', 'Private Balcony', 'Complimentary Breakfast', 'Free Swimming'],
    media: [
      { src: '/IMG_0697.JPG', alt: 'Balcony Suite' },
      { src: '/IMG_0710.JPG', alt: 'Balcony Suite Living Space' },
      { src: '/IMG_0714.JPG', alt: 'Paramount Place View' },
      { src: '/IMG_0699.JPG', alt: 'Courtyard Pool View' },
      { src: '/IMG_0383.mov', type: 'video', poster: '/IMG_0697.JPG', alt: 'Balcony Suite Video Tour' },
    ],
  },
];

export default function RoomsCatalogPage() {
  const rooms = useHotelStore((state) => state.rooms);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');

  const visibleCategories = useMemo(() => {
    if (selectedCategoryId === 'all') return SUITE_CATEGORIES;
    return SUITE_CATEGORIES.filter((c) => c.id === selectedCategoryId);
  }, [selectedCategoryId]);

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="mb-10 text-center max-w-3xl mx-auto">
        <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
          Rooms &amp; Suites
        </h1>
        <p className="mt-3 text-sm text-[#334155] leading-relaxed font-light">
          Four thoughtfully crafted categories in Elewuro, Akobo, Ibadan — each with complimentary breakfast, free swimming, free Wi-Fi, and 24/7 power.
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center justify-center gap-2 flex-wrap mb-10">
        <button
          type="button"
          onClick={() => setSelectedCategoryId('all')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${selectedCategoryId === 'all'
            ? 'bg-navy-900 text-ivory-50 border-navy-900 shadow-sm'
            : 'bg-[#FBF5DF] text-[#1E293B] border-[#E5D8B0] hover:bg-ivory-200'
            }`}
        >
          All Categories
        </button>
        {SUITE_CATEGORIES.map((cat) => {
          const isSelected = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${isSelected
                ? 'bg-navy-900 text-ivory-50 border-navy-900 shadow-sm'
                : 'bg-[#FBF5DF] text-[#1E293B] border-[#E5D8B0] hover:bg-ivory-200'
                }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* 4 Category Cards Grid (2x2 on Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        {visibleCategories.map((cat) => {
          const matchingRoom =
            rooms.find(
              (r) => r.category === cat.storeCategory && r.occupancyStatus === 'AVAILABLE'
            ) || rooms.find((r) => r.id === cat.fallbackRoomId);
          const targetRoomId = matchingRoom?.id || cat.fallbackRoomId;

          return (
            <Card
              key={cat.id}
              hoverEffect
              className="overflow-hidden flex flex-col justify-between border-[#E5D8B0] bg-white shadow-sm"
            >
              <div>
                {/* Image & Video Carousel */}
                <MediaCarousel
                  slides={cat.media}
                  aspectClassName="aspect-[16/10]"
                  showCounter={false}
                  overlayTopLeft={
                    <span className="px-2.5 py-1 rounded-md bg-navy-900/90 backdrop-blur-sm text-gold-400 text-xs font-bold border border-gold-500/40 shadow-sm">
                      {cat.label}
                    </span>
                  }
                  overlayTopRight={
                    <Badge
                      variant="gold"
                      size="sm"
                      className="backdrop-blur-md bg-black/60 border-white/20 text-white font-medium"
                    >
                      10% Off
                    </Badge>
                  }
                  overlayBottom={
                    <div className="flex items-center justify-between text-xs text-ivory-100 bg-[#1E293B]/80 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
                      <span>{cat.dimensions}</span>
                      <span>Up to {cat.capacity} Guests</span>
                    </div>
                  }
                />

                <CardContent className="p-5 sm:p-6 space-y-3">
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#1E293B]">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {cat.bedConfiguration}
                    </p>
                    <p className="text-xs sm:text-sm text-[#334155] mt-2 leading-relaxed">
                      {cat.description}
                    </p>
                  </div>

                  {/* Amenity Chips */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {cat.amenities.map((amenity) => (
                      <span
                        key={amenity}
                        className="px-2.5 py-1 rounded text-[11px] font-medium bg-ivory-200 text-[#1E293B]"
                      >
                        {amenity}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </div>

              <div className="p-5 sm:p-6 pt-4 border-t border-[#E5D8B0]/60">
                <div className="flex items-baseline justify-between mb-4">
                  <span className="text-xs text-[#475569]">Nightly Rate</span>
                  <div className="text-right">
                    <span className="text-xs line-through text-[#64748B] mr-2">
                      {formatCurrency(cat.originalRate)}
                    </span>
                    <span className="font-serif text-2xl font-bold text-gold-700">
                      {formatCurrency(cat.nightlyRate)}
                    </span>
                    <span className="text-[11px] text-[#475569]"> / night</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Link href={`/rooms/${targetRoomId}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-xs"
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      Details
                    </Button>
                  </Link>
                  <Link href={`/booking?roomId=${targetRoomId}`}>
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full text-xs bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold"
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Book Now
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-16 -mx-4 sm:-mx-6 lg:-mx-8">
        <PricingSection />
      </div>
    </div>
  );
}
