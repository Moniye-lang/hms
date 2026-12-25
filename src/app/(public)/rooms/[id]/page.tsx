'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useHotelStore } from '@/store';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  BedDouble,
  Users,
  Calendar,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Wifi,
  Coffee,
  Tv,
  Bath,
  Shield,
  Clock,
  Waves,
  Car,
  Compass,
  Star,
  Maximize2,
} from 'lucide-react';
import {
  formatCurrency,
  getOccupancyBadgeVariant,
  getHousekeepingBadgeVariant,
} from '@/lib/formatters';
import {
  calculateNights,
  getTodayDateString,
  getTomorrowDateString,
  getNextDayDateString,
  isValidDateRange,
} from '@/lib/dateUtils';

export default function RoomDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params?.id as string;

  const rooms = useHotelStore((state) => state.rooms);
  const room = rooms.find((r) => r.id === roomId || r.roomNumber === roomId);

  // Gallery state
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  // Booking Widget State
  const [widgetCheckIn, setWidgetCheckIn] = useState(getTodayDateString());
  const [widgetCheckOut, setWidgetCheckOut] = useState(getTomorrowDateString());
  const [widgetGuests, setWidgetGuests] = useState('2');

  useEffect(() => {
    const today = getTodayDateString();
    const tomorrow = getTomorrowDateString();
    setWidgetCheckIn((prev) => {
      if (!prev || prev < today) {
        setWidgetCheckOut(tomorrow);
        return today;
      }
      return prev;
    });
  }, []);

  if (!room) {
    return (
      <div className="flex-1 max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-[#1E293B]">
          Suite Not Located
        </h2>
        <p className="text-sm text-[#475569]">
          We could not locate room identifier &quot;{roomId}&quot; in our catalog.
        </p>
        <Link href="/rooms">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Back to Room Catalog
          </Button>
        </Link>
      </div>
    );
  }

  // Calculate nights and pricing for widget
  const nights = calculateNights(widgetCheckIn, widgetCheckOut);
  const subtotal = room.nightlyRate * nights;
  const tax = Math.round(subtotal * 0.1 * 100) / 100;
  const grandTotal = subtotal + tax;

  const handleProceedToBooking = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(
      `/booking?roomId=${encodeURIComponent(room.id)}&checkIn=${encodeURIComponent(
        widgetCheckIn
      )}&checkOut=${encodeURIComponent(widgetCheckOut)}&guests=${encodeURIComponent(widgetGuests)}`
    );
  };

  // Room video mapping (lazy-loaded only when guest selects the Video slide — 0% idle CPU)
  const roomVideoByCategory: Record<string, string> = {
    'Standard Deluxe': '/IMG_0351.mov',
    'Executive Suite': '/IMG_0356.mov',
    'Grand Luxury Suite': '/IMG_0374.mov',
    'Presidential Penthouse': '/IMG_0383.mov',
  };
  const roomVideoSrc = roomVideoByCategory[room.category] || '/67AABA23-0ED3-4115-8A86-D43E75569E89.MP4';

  // Images show first, followed by the Room Video Tour
  const galleryMedia: Array<{ type: 'image' | 'video'; src: string; poster?: string; label: string }> = [
    { type: 'image', src: room.imageUrl.replace('.jpg', '.svg'), label: `${room.category} Interior` },
    { type: 'image', src: '/images/hero-hotel.jpg', label: 'Courtyard Pool View' },
    { type: 'image', src: '/images/amenities/executive-lounge.svg', label: 'Lounge & Amenities' },
    { type: 'video', src: roomVideoSrc, poster: room.imageUrl.replace('.jpg', '.svg'), label: 'Room Video Tour' },
  ];
  const activeMedia = galleryMedia[activePhotoIndex] || galleryMedia[0];

  return (
    <div className="flex-1 py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Top Breadcrumb */}
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/rooms"
          className="inline-flex items-center gap-1.5 text-xs text-[#475569] hover:text-gold-700 transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Suites</span>
        </Link>

        <div className="flex items-center gap-2">
          <Badge variant="gold" size="sm">
            Featured Residence
          </Badge>
        </div>
      </div>

      {/* Main Grid: Gallery & Specifications + Sticky Booking Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Left 2 Cols: Details & Gallery */}
        <div className="lg:col-span-2 space-y-10">
          {/* Header Title */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold-700 mb-1">
              <Sparkles className="w-3.5 h-3.5 text-gold-600" />
              <span>Floor {room.floor} • Suite {room.roomNumber}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1E293B]">
              {room.category}
            </h1>
            <p className="text-sm text-[#475569] mt-1">
              Paramount Place • Ibadan, Oyo State
            </p>
          </div>

          {/* Interactive Multi-Photo Gallery (Images First, Then Room Video) */}
          <div className="space-y-3">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#1E293B] border border-gold-500/20 shadow-md relative group">
              {activeMedia.type === 'video' ? (
                <video
                  key={activeMedia.src}
                  src={activeMedia.src}
                  poster={activeMedia.poster}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <img
                  src={activeMedia.src}
                  alt={activeMedia.label}
                  className="w-full h-full object-cover transition-all duration-500"
                />
              )}
              <button
                type="button"
                onClick={() =>
                  setActivePhotoIndex((prev) => (prev - 1 + galleryMedia.length) % galleryMedia.length)
                }
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#1E293B]/80 hover:bg-[#1E293B] text-[#FDF8E7] border border-white/20 flex items-center justify-center shadow-md transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActivePhotoIndex((prev) => (prev + 1) % galleryMedia.length)
                }
                aria-label="Next slide"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#1E293B]/80 hover:bg-[#1E293B] text-[#FDF8E7] border border-white/20 flex items-center justify-center shadow-md transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <div className="absolute top-4 right-4 bg-[#1E293B]/80 backdrop-blur-sm text-ivory-100 text-xs px-3 py-1 rounded-full border border-white/10 pointer-events-none">
                {activeMedia.type === 'video'
                  ? '▶ Room Video Tour'
                  : `Photo ${activePhotoIndex + 1} of ${galleryMedia.length - 1}`}
              </div>
            </div>

            {/* Gallery Thumbnails (Images First, Video Last) */}
            <div className="flex flex-wrap gap-3">
              {galleryMedia.map((media, idx) => (
                <button
                  key={media.label}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  className={`relative aspect-[16/10] w-24 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    activePhotoIndex === idx
                      ? 'border-gold-500 scale-105 shadow-md'
                      : 'border-[#E5D8B0] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={media.type === 'video' ? media.poster || '/images/hero-hotel.jpg' : media.src}
                    alt={media.label}
                    className="w-full h-full object-cover"
                  />
                  {media.type === 'video' && (
                    <div className="absolute inset-0 bg-[#1E293B]/55 flex flex-col items-center justify-center text-[#FDF8E7]">
                      <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#1E293B] flex items-center justify-center text-[10px] font-bold pl-0.5">
                        ▶
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">Video</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Core Specifications Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-white border border-[#E5D8B0]">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                Capacity
              </p>
              <p className="font-serif text-lg font-bold text-[#1E293B] mt-0.5">
                {room.capacity} Guests
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                Bed Configuration
              </p>
              <p className="font-serif text-lg font-bold text-[#1E293B] mt-0.5">
                {room.bedConfiguration}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                Floor Level
              </p>
              <p className="font-serif text-lg font-bold text-[#1E293B] mt-0.5">
                Floor {room.floor}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                Nightly Rate
              </p>
              <p className="font-serif text-lg font-bold text-gold-700 mt-0.5">
                {formatCurrency(room.nightlyRate)}
              </p>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#1E293B]">
              About This Residence
            </h2>
            <p className="text-sm text-[#1E293B] leading-relaxed font-light">
              {room.description}
            </p>
            <p className="text-sm text-[#334155] leading-relaxed font-light">
              Tailored with warm modern finishes, curated artwork, and calm ivory tones, this room offers a quiet sanctuary for restorative rest in Oyo State.
            </p>
          </div>

          {/* Full Luxury Amenities Roster */}
          <div className="space-y-4 pt-4 border-t border-[#E5D8B0]">
            <h2 className="font-serif text-xl font-bold text-[#1E293B]">
              Suite Amenities &amp; Services
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {room.amenities.map((amenity, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#E5D8B0]/60 text-xs text-charcoal-800"
                >
                  <div className="w-7 h-7 rounded-lg bg-gold-100 text-gold-800 flex items-center justify-center shrink-0">
                    <CheckCircle className="w-4 h-4 text-gold-600" />
                  </div>
                  <span className="font-medium">{amenity}</span>
                </div>
              ))}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#E5D8B0]/60 text-xs text-charcoal-800">
                <div className="w-7 h-7 rounded-lg bg-gold-100 text-gold-800 flex items-center justify-center shrink-0">
                  <Wifi className="w-4 h-4 text-gold-600" />
                </div>
                <span className="font-medium">Gigabit Ultra-High-Speed Wi-Fi</span>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#E5D8B0]/60 text-xs text-charcoal-800">
                <div className="w-7 h-7 rounded-lg bg-gold-100 text-gold-800 flex items-center justify-center shrink-0">
                  <Coffee className="w-4 h-4 text-gold-600" />
                </div>
                <span className="font-medium">Nespresso Grand Cru Coffee Atelier</span>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#E5D8B0]/60 text-xs text-charcoal-800">
                <div className="w-7 h-7 rounded-lg bg-gold-100 text-gold-800 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-gold-600" />
                </div>
                <span className="font-medium">24/7 Dedicated Concierge &amp; Room Dining</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Sticky Booking Widget */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 bg-white rounded-2xl p-6 shadow-xl border border-gold-500/30 space-y-6">
            <div className="flex items-baseline justify-between border-b border-[#E5D8B0]/60 pb-4">
              <div>
                <span className="font-serif text-3xl font-bold text-gold-700">
                  {formatCurrency(room.nightlyRate)}
                </span>
                <span className="text-xs text-[#475569]"> / night</span>
              </div>
              <Badge variant="gold" size="sm">Direct Rate</Badge>
            </div>

            <form onSubmit={handleProceedToBooking} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gold-600" />
                  Check-In
                </label>
                <input
                  type="date"
                  required
                  value={widgetCheckIn}
                  min={getTodayDateString()}
                  onChange={(e) => {
                    const val = e.target.value;
                    setWidgetCheckIn(val);
                    const nextDay = getNextDayDateString(val);
                    if (nextDay) setWidgetCheckOut(nextDay);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gold-600" />
                  Check-Out
                </label>
                <input
                  type="date"
                  required
                  value={widgetCheckOut}
                  min={getNextDayDateString(widgetCheckIn) || getTomorrowDateString()}
                  onChange={(e) => setWidgetCheckOut(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#334155] mb-1.5 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-gold-600" />
                  Guests
                </label>
                <select
                  value={widgetGuests}
                  onChange={(e) => setWidgetGuests(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-300 bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-500"
                >
                  {Array.from({ length: room.capacity }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num.toString()}>
                      {num} {num === 1 ? 'Guest' : 'Guests'} (Max {room.capacity})
                    </option>
                  ))}
                </select>
              </div>

              {/* Price Calculation Summary */}
              <div className="pt-3 border-t border-[#E5D8B0]/60 space-y-2 text-xs">
                <div className="flex justify-between text-[#334155]">
                  <span>
                    {formatCurrency(room.nightlyRate)} × {nights} night{nights > 1 ? 's' : ''}
                  </span>
                  <span className="font-medium text-[#1E293B]">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#334155]">
                  <span>Taxes &amp; Hotel Fee (10%)</span>
                  <span className="font-medium text-[#1E293B]">{formatCurrency(tax)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#1E293B] pt-2 border-t border-ivory-100">
                  <span>Estimated Total</span>
                  <span className="font-serif text-lg text-gold-700">{formatCurrency(grandTotal)}</span>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full bg-gradient-to-r from-gold-600 to-gold-500 hover:from-gold-500 hover:to-gold-400 text-charcoal-950 font-bold shadow-lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Proceed to Reservation
              </Button>
            </form>

            <div className="text-[11px] text-[#475569] text-center space-y-1">
              <p>Instant confirmation • No external gateway required</p>
              <p className="text-gold-700 font-medium">Generates dynamic access code for guest portal</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
