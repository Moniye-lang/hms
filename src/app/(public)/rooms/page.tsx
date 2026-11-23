'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  BedDouble,
  Users,
  Search,
  SlidersHorizontal,
  ArrowRight,
  Sparkles,
  Maximize2,
  Check,
  RotateCcw,
  Eye,
} from 'lucide-react';
import { formatCurrency, getOccupancyBadgeVariant, getHousekeepingBadgeVariant } from '@/lib/formatters';
import type { RoomCategory, Room } from '@/store/types';

const CATEGORIES: ('All' | RoomCategory)[] = [
  'All',
  'Standard Deluxe',
  'Executive Suite',
  'Grand Luxury Suite',
  'Presidential Penthouse',
];

const BED_TYPES = ['All', 'King', 'Queen', 'Twin', 'California King', 'Emperor King'];

export default function RoomsCatalogPage() {
  const rooms = useHotelStore((state) => state.rooms);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<'All' | RoomCategory>('All');
  const [minCapacity, setMinCapacity] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [selectedBedType, setSelectedBedType] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);

  // Filtered rooms logic
  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      // Category filter
      if (selectedCategory !== 'All' && room.category !== selectedCategory) {
        return false;
      }
      // Capacity filter
      if (minCapacity > 0 && room.capacity < minCapacity) {
        return false;
      }
      // Price filter
      if (room.nightlyRate > maxPrice) {
        return false;
      }
      // Bed type filter
      if (selectedBedType !== 'All' && !room.bedConfiguration.toLowerCase().includes(selectedBedType.toLowerCase())) {
        return false;
      }
      // Availability filter
      if (onlyAvailable && room.occupancyStatus !== 'AVAILABLE') {
        return false;
      }
      // Search query filter (room number, description, category, amenities)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesNumber = room.roomNumber.toLowerCase().includes(query);
        const matchesCategory = room.category.toLowerCase().includes(query);
        const matchesDesc = room.description.toLowerCase().includes(query);
        const matchesAmenity = room.amenities.some((a) => a.toLowerCase().includes(query));
        if (!matchesNumber && !matchesCategory && !matchesDesc && !matchesAmenity) {
          return false;
        }
      }
      return true;
    });
  }, [rooms, selectedCategory, minCapacity, maxPrice, selectedBedType, onlyAvailable, searchQuery]);

  const handleResetFilters = () => {
    setSelectedCategory('All');
    setMinCapacity(0);
    setMaxPrice(1500);
    setSelectedBedType('All');
    setSearchQuery('');
    setOnlyAvailable(false);
  };

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="mb-10 text-center max-w-3xl mx-auto">
        <Badge variant="gold" size="md" className="mb-3">
          <Sparkles className="w-3.5 h-3.5 mr-1 text-gold-600" />
          The Grand Paramount Collection
        </Badge>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-charcoal-900 tracking-tight">
          Rooms, Suites &amp; Penthouse Residences
        </h1>
        <p className="mt-3 text-sm text-charcoal-600 leading-relaxed font-light">
          Twenty-four sovereign sanctuaries across four distinct tiers, curated with hand-finished Italian furnishings, marble baths, and modern smart-room hospitality technology.
        </p>
      </div>

      {/* Filter Toolbar Card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-ivory-300 mb-8 space-y-6">
        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {CATEGORIES.map((cat) => {
            const count = cat === 'All' ? rooms.length : rooms.filter((r) => r.category === cat).length;
            const isSelected = selectedCategory === cat;

            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-2 border ${
                  isSelected
                    ? 'bg-navy-900 text-ivory-50 border-navy-900 shadow-sm'
                    : 'bg-ivory-100 text-charcoal-700 border-ivory-300 hover:bg-ivory-200 hover:border-charcoal-300'
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    isSelected ? 'bg-gold-500 text-charcoal-950 font-bold' : 'bg-ivory-300 text-charcoal-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detailed Filter Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-ivory-200 items-end">
          {/* Keyword Search */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-gold-600" />
              Search Suites
            </label>
            <input
              type="text"
              placeholder="e.g. 304, balcony, marble..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
            />
          </div>

          {/* Guest Capacity Filter */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-gold-600" />
              Min. Capacity
            </label>
            <select
              value={minCapacity}
              onChange={(e) => setMinCapacity(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
            >
              <option value="0">Any Capacity</option>
              <option value="2">2+ Guests (Couples)</option>
              <option value="3">3+ Guests (Executive)</option>
              <option value="4">4+ Guests (Families)</option>
              <option value="6">6 Guests (Penthouse)</option>
            </select>
          </div>

          {/* Bed Configuration Filter */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 flex items-center gap-1.5">
              <BedDouble className="w-3.5 h-3.5 text-gold-600" />
              Bed Configuration
            </label>
            <select
              value={selectedBedType}
              onChange={(e) => setSelectedBedType(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
            >
              {BED_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type === 'All' ? 'All Bed Configurations' : `${type} Bed`}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label className="font-semibold uppercase tracking-wider text-charcoal-600">
                Max Nightly Rate
              </label>
              <span className="font-serif font-bold text-gold-700">{formatCurrency(maxPrice)}</span>
            </div>
            <input
              type="range"
              min="200"
              max="1500"
              step="50"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full h-2 bg-ivory-300 rounded-lg appearance-none cursor-pointer accent-gold-600"
            />
          </div>

          {/* Available Checkbox & Reset */}
          <div className="flex items-center justify-between sm:justify-end gap-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-charcoal-700 select-none">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="w-4 h-4 rounded text-gold-600 focus:ring-gold-500 border-charcoal-300"
              />
              <span className="font-medium">Available Only</span>
            </label>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              leftIcon={<RotateCcw className="w-3 h-3 text-charcoal-500" />}
              className="text-xs text-charcoal-500 hover:text-charcoal-900"
            >
              Reset
            </Button>
          </div>
        </div>
      </div>

      {/* Catalog Results Header */}
      <div className="flex items-center justify-between mb-6">
        <p className="text-xs text-charcoal-500">
          Showing <strong className="text-charcoal-900 font-semibold">{filteredRooms.length}</strong> of{' '}
          {rooms.length} suites
        </p>
        <span className="text-[11px] text-charcoal-400">
          Direct bookings receive complimentary valet parking &amp; welcome amenities
        </span>
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-ivory-300 max-w-lg mx-auto space-y-4">
          <SlidersHorizontal className="w-8 h-8 text-gold-600 mx-auto" />
          <h3 className="font-serif text-lg font-bold text-charcoal-900">
            No suites match your filter criteria
          </h3>
          <p className="text-xs text-charcoal-500">
            Try adjusting your guest capacity, price range, or category filters to view available options.
          </p>
          <Button variant="outline" size="sm" onClick={handleResetFilters}>
            Clear All Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {filteredRooms.map((room) => {
            const isAvailable = room.occupancyStatus === 'AVAILABLE';

            return (
              <Card
                key={room.id}
                hoverEffect
                className="overflow-hidden flex flex-col justify-between border-ivory-300 bg-white shadow-sm"
              >
                <div>
                  {/* Photo Preview & Badges */}
                  <div className="relative aspect-[16/10] bg-navy-950 overflow-hidden group">
                    <img
                      src={room.imageUrl.replace('.jpg', '.svg')}
                      alt={`Room ${room.roomNumber} - ${room.category}`}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                      <span className="px-2.5 py-1 rounded-md bg-navy-900/90 backdrop-blur-sm text-gold-400 font-mono text-xs font-bold border border-gold-500/40 shadow-sm">
                        Suite {room.roomNumber}
                      </span>
                    </div>

                    <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
                      <Badge variant={getOccupancyBadgeVariant(room.occupancyStatus)} size="sm">
                        {room.occupancyStatus}
                      </Badge>
                      <Badge variant={getHousekeepingBadgeVariant(room.housekeepingStatus)} size="sm">
                        {room.housekeepingStatus}
                      </Badge>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-ivory-100 bg-navy-950/80 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
                      <span>Floor {room.floor}</span>
                      <span>{room.capacity} Guests Max</span>
                    </div>
                  </div>

                  <CardContent className="p-5 space-y-3">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-charcoal-900">
                        {room.category}
                      </h3>
                      <p className="text-xs text-charcoal-500 mt-0.5 flex items-center gap-2">
                        <span>{room.bedConfiguration}</span>
                      </p>
                      <p className="text-xs text-charcoal-600 mt-2 line-clamp-2 leading-relaxed">
                        {room.description}
                      </p>
                    </div>

                    {/* Amenity Chips */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {room.amenities.slice(0, 3).map((amenity, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded text-[10px] font-medium bg-ivory-200 text-charcoal-700"
                        >
                          {amenity}
                        </span>
                      ))}
                      {room.amenities.length > 3 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium text-gold-700 bg-gold-100">
                          +{room.amenities.length - 3} more
                        </span>
                      )}
                    </div>
                  </CardContent>
                </div>

                <div className="p-5 pt-0 border-t border-ivory-200 mt-3">
                  <div className="flex items-baseline justify-between mb-4">
                    <span className="text-xs text-charcoal-500">Nightly Rate</span>
                    <div className="text-right">
                      <span className="font-serif text-2xl font-bold text-gold-700">
                        {formatCurrency(room.nightlyRate)}
                      </span>
                      <span className="text-[11px] text-charcoal-500"> / night</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/rooms/${room.id}`}>
                      <Button variant="outline" size="sm" className="w-full text-xs" leftIcon={<Eye className="w-3.5 h-3.5" />}>
                        Details
                      </Button>
                    </Link>
                    <Link href={`/booking?roomId=${room.id}`}>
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
      )}
    </div>
  );
}
