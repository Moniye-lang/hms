'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Calendar,
  Users,
  Check,
  CheckCircle2,
  ArrowRight,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { RENTABLE_SPACES, type RentableSpace } from '@/lib/spacesData';
import { formatCurrency } from '@/lib/formatters';
import { getTodayDateString } from '@/lib/dateUtils';
import { useHotelStore } from '@/store';

const EVENT_TYPES = [
  'Private Dinner',
  'Birthday Celebration',
  'Corporate / Executive Meeting',
  'Bridal / Baby Shower',
  'Family Gathering',
  'Cocktail & Lounge Party',
  'Other Event',
];

const TIME_SLOTS = [
  { id: 'morning', label: 'Morning (9:00 AM – 2:00 PM)' },
  { id: 'afternoon', label: 'Afternoon (2:00 PM – 7:00 PM)' },
  { id: 'evening', label: 'Evening (6:00 PM – 12:00 AM)' },
  { id: 'full_day', label: 'Full Day Access' },
];

function SpaceRentingContent() {
  const searchParams = useSearchParams();
  const initialSpaceParam = searchParams.get('space');
  const submitStaffReport = useHotelStore((s) => s.submitStaffReport);

  const [selectedSpaceId, setSelectedSpaceId] = useState<RentableSpace['id']>('pool-area');
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  // Booking form state
  const [eventDate, setEventDate] = useState(getTodayDateString());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[2].id);
  const [guestCount, setGuestCount] = useState('25');
  const [eventType, setEventType] = useState(EVENT_TYPES[0]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  useEffect(() => {
    if (
      initialSpaceParam &&
      RENTABLE_SPACES.some((s) => s.id === initialSpaceParam)
    ) {
      setSelectedSpaceId(initialSpaceParam as RentableSpace['id']);
      setActivePhotoIdx(0);
    }
  }, [initialSpaceParam]);

  const activeSpace =
    RENTABLE_SPACES.find((s) => s.id === selectedSpaceId) || RENTABLE_SPACES[0];

  const savings = activeSpace.originalRate - activeSpace.rate;
  const activePhoto = activeSpace.media[activePhotoIdx] || activeSpace.media[0];

  const handleSelectSpace = (id: RentableSpace['id']) => {
    setSelectedSpaceId(id);
    setActivePhotoIdx(0);
    setConfirmedRef(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !email.trim()) return;

    const ref = `SP-${Math.floor(10000 + Math.random() * 90000)}`;
    const slotLabel = TIME_SLOTS.find((t) => t.id === timeSlot)?.label || timeSlot;

    submitStaffReport({
      department: 'room_management',
      title: `Space Renting Request: ${activeSpace.name} (${ref})`,
      reportedBy: `${fullName.trim()} (${phone.trim()})`,
      priority: 'attention',
      summary: `Event: ${eventType}\nDate: ${eventDate}\nTime: ${slotLabel}\nGuests: ${guestCount}\nEmail: ${email.trim()}\nNotes: ${notes.trim() || 'None'}`,
      metrics: {
        Space: activeSpace.name,
        Date: eventDate,
        Guests: guestCount,
        Rate: formatCurrency(activeSpace.rate),
      },
    });

    setConfirmedRef(ref);
  };

  return (
    <div className="flex-1 py-10 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-10">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
          Private Hire · 10% Off · Elewuro, Akobo, Ibadan
        </span>
        <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
          Space Renting &amp; Private Hire
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] font-light leading-relaxed">
          Explore photos of our signature event spaces and reserve your preferred venue in one simple step.
        </p>
      </div>

      {/* Space Selector Pills */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        {RENTABLE_SPACES.map((space) => {
          const isSelected = space.id === activeSpace.id;
          return (
            <button
              key={space.id}
              type="button"
              onClick={() => handleSelectSpace(space.id)}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all border cursor-pointer ${
                isSelected
                  ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B] shadow-sm'
                  : 'bg-[#FBF5DF] text-[#1E293B] border-[#E5D8B0] hover:bg-white'
              }`}
            >
              {space.name}
            </button>
          );
        })}
      </div>

      {/* Multi-Picture Showcase Card for Selected Space */}
      <section className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6 lg:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Main Photo + Multiple Thumbnail Pictures */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#E5D8B0] bg-[#1E293B]">
              <img
                key={activePhoto.src}
                src={activePhoto.src}
                alt={activePhoto.alt || activeSpace.name}
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#1E293B]/85 text-[#E5C158] text-[11px] font-bold uppercase tracking-wider border border-[#E5C158]/30">
                {activeSpace.name}
              </div>
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-semibold">
                Photo {activePhotoIdx + 1} of {activeSpace.media.length}
              </div>
            </div>

            {/* Thumbnail Strip (Multiple Pictures) */}
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {activeSpace.media.map((photo, idx) => (
                <button
                  key={`${photo.src}-${idx}`}
                  type="button"
                  onClick={() => setActivePhotoIdx(idx)}
                  className={`relative aspect-[16/10] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    idx === activePhotoIdx
                      ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/40'
                      : 'border-[#E5D8B0] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={photo.src}
                    alt={photo.alt || `${activeSpace.name} photo ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Right: Space Info, Pricing & Highlights */}
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
                {activeSpace.tagline}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">
                {activeSpace.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                {activeSpace.description}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs line-through text-[#64748B]">
                    {formatCurrency(activeSpace.originalRate)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#D4AF37]/20 text-[#B48A1E]">
                    10% Off
                  </span>
                </div>
                <span className="text-2xl font-bold text-[#1E293B]">
                  {formatCurrency(activeSpace.rate)}
                </span>
                <span className="text-xs text-[#475569] ml-1">/ event</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] text-xs font-semibold">
                <Users className="w-3.5 h-3.5" />
                <span>{activeSpace.capacity}</span>
              </span>
            </div>

            <ul className="space-y-2">
              {activeSpace.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-[#1E293B]">
                  <Check className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <a
              href="#reserve-space-form"
              className="w-full min-h-[44px] px-5 py-3 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Reserve {activeSpace.name}</span>
              <ArrowRight className="w-4 h-4 text-[#E5C158]" />
            </a>
          </div>
        </div>
      </section>

      {/* Space Renting Booking Section (Matches /booking layout) */}
      <section id="reserve-space-form" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 xl:col-span-8 bg-white rounded-2xl p-6 sm:p-8 border border-[#E5D8B0] shadow-sm space-y-6">
          <div className="pb-4 border-b border-[#E5D8B0]/60 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-700 block">
              Reserve Event Venue
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1E293B]">
              Book {activeSpace.name}
            </h2>
            <p className="text-xs text-[#475569]">
              Complete your event details below. Our Ibadan events team will confirm availability immediately.
            </p>
          </div>

          {confirmedRef ? (
            <div className="p-6 sm:p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <span className="text-xs font-mono font-bold text-emerald-800 uppercase">
                  Ref: {confirmedRef}
                </span>
                <h3 className="text-xl font-bold text-emerald-950">
                  Space Booking Request Received
                </h3>
                <p className="text-xs sm:text-sm text-emerald-800 max-w-md mx-auto leading-relaxed">
                  Thank you, <strong>{fullName}</strong>. Your request for <strong>{activeSpace.name}</strong> on <strong>{eventDate}</strong> ({formatCurrency(activeSpace.rate)}) has been sent to our Admin &amp; Front Desk team.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedRef(null);
                    setNotes('');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#1E293B] text-[#FDF8E7] text-xs font-semibold cursor-pointer"
                >
                  Book Another Space
                </button>
                <Link
                  href="/rooms"
                  className="px-5 py-2.5 rounded-xl bg-white border border-[#E5D8B0] text-[#1E293B] text-xs font-semibold"
                >
                  Explore Rooms &amp; Suites
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Selected Space *
                  </label>
                  <select
                    value={selectedSpaceId}
                    onChange={(e) => handleSelectSpace(e.target.value as RentableSpace['id'])}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  >
                    {RENTABLE_SPACES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {formatCurrency(s.rate)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={getTodayDateString()}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Time Window
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {slot.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Event Type
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Expected Guests
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={guestCount}
                    onChange={(e) => setGuestCount(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E5D8B0]/60">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tunde Adebayo"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Phone (Nigeria) *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. +234 803 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. tunde@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                  Special Requests / Catering Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Let us know about decor, catering, DJ/sound, or seating preferences..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-6 py-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Confirm Space Booking Request</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        {/* Sticky Live Pricing Summary */}
        <aside className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-[#1E293B] text-[#FDF8E7] p-6 sm:p-7 space-y-5 lg:sticky lg:top-24 shadow-lg">
          <div className="space-y-1 pb-4 border-b border-white/15">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5C158] block">
              Space Hire Summary
            </span>
            <h3 className="text-xl font-bold text-white">{activeSpace.name}</h3>
            <p className="text-xs text-[#FDF8E7]/75">{activeSpace.capacity}</p>
          </div>

          <div className="space-y-2.5 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2 text-[#FDF8E7]/80">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#E5C158]" />
                Event Date
              </span>
              <span className="font-semibold text-white">{eventDate}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[#FDF8E7]/80">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#E5C158]" />
                Guests
              </span>
              <span className="font-semibold text-white">{guestCount} Guests</span>
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[#FDF8E7]/75">
              <span>Standard Rate</span>
              <span className="line-through">{formatCurrency(activeSpace.originalRate)}</span>
            </div>
            <div className="flex items-center justify-between text-[#E5C158] font-semibold">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                10% Launch Discount
              </span>
              <span>-{formatCurrency(savings)}</span>
            </div>
            <div className="pt-3 border-t border-white/15 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-white">Total Venue Fee</span>
              <span className="text-2xl font-bold text-[#E5C158]">
                {formatCurrency(activeSpace.rate)}
              </span>
            </div>
          </div>

          <div className="pt-2 flex items-start gap-2 text-[11px] text-[#FDF8E7]/75">
            <ShieldCheck className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
            <span>
              Includes 24/7 uninterrupted power, secure gated parking, and dedicated on-site event coordination.
            </span>
          </div>
        </aside>
      </section>
    </div>
  );
}

export default function SpacesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[#334155]">Loading spaces...</div>
      }
    >
      <SpaceRentingContent />
    </Suspense>
  );
}
