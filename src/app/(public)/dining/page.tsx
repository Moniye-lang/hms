'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { initialRestaurantMenuItems, initialLoungeMenuItems } from '@/store/seedData';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  UtensilsCrossed,
  Wine,
  Clock,
  Sparkles,
  Award,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';

export default function DiningShowcasePage() {
  const [activeTab, setActiveTab] = useState<'restaurant' | 'lounge'>('restaurant');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Filter categories
  const currentItems = activeTab === 'restaurant' ? initialRestaurantMenuItems : initialLoungeMenuItems;
  const categories = ['All', ...Array.from(new Set(currentItems.map((item) => item.category)))];

  const filteredItems = currentItems.filter((item) =>
    selectedCategory === 'All' ? true : item.category === selectedCategory
  );

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="mb-12 text-center max-w-3xl mx-auto">
        <Badge variant="gold" size="md" className="mb-3">
          <Sparkles className="w-3.5 h-3.5 mr-1 text-gold-600" />
          Gastronomy &amp; Mixology
        </Badge>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-charcoal-900 tracking-tight">
          Culinary Artistry &amp; Vintage Cellars
        </h1>
        <p className="mt-3 text-sm text-charcoal-600 leading-relaxed font-light">
          From Michelin-caliber tasting menus celebrating sustainably foraged terroir to clandestine single-barrel bourbon cocktails accompanied by nightly acoustic jazz.
        </p>
      </div>

      {/* Department Toggle Pills */}
      <div className="flex justify-center mb-10">
        <div className="inline-flex p-1.5 rounded-2xl bg-white border border-ivory-300 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setActiveTab('restaurant');
              setSelectedCategory('All');
            }}
            className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'restaurant'
                ? 'bg-navy-900 text-ivory-50 shadow-md'
                : 'text-charcoal-600 hover:text-charcoal-900'
            }`}
          >
            <UtensilsCrossed className="w-4 h-4 text-gold-500" />
            <span>The Paramount Dining Room</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('lounge');
              setSelectedCategory('All');
            }}
            className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'lounge'
                ? 'bg-navy-900 text-ivory-50 shadow-md'
                : 'text-charcoal-600 hover:text-charcoal-900'
            }`}
          >
            <Wine className="w-4 h-4 text-gold-500" />
            <span>The Gilded Obsidian Lounge</span>
          </button>
        </div>
      </div>

      {/* Active Department Spotlight Banner */}
      {activeTab === 'restaurant' ? (
        <div className="bg-white rounded-3xl overflow-hidden border border-ivory-300 shadow-sm mb-12 grid grid-cols-1 lg:grid-cols-2">
          <div className="relative aspect-[16/10] lg:aspect-auto bg-navy-950 overflow-hidden">
            <img
              src="/images/restaurant/restaurant-main.svg"
              alt="The Paramount Dining Room Interior"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 text-ivory-100">
              <Badge variant="gold" size="sm" className="mb-2">Executive Chef Laurent Mercier</Badge>
              <h3 className="font-serif text-2xl font-bold">Contemporary American Haute Cuisine</h3>
              <p className="text-xs text-ivory-300 mt-1">Sustainably sourced • Michelin Guide Recommended</p>
            </div>
          </div>

          <div className="p-8 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-gold-700 uppercase tracking-widest">
                <Award className="w-4 h-4" />
                <span>Atmosphere &amp; Standards</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal-900">
                A Symphony of Seasonal Terroir
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                Our main dining room features soaring coffered ceilings, Venetian plaster finishes, and warm candlelight. Each service showcases seasonal seafood, dry-aged heritage beef, and organic produce sourced from small biodynamic purveyors.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-ivory-200 text-xs">
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Breakfast &amp; Brunch</span>
                  <span className="text-charcoal-800 font-medium">Daily 7:00 AM – 11:30 AM</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Dinner Service</span>
                  <span className="text-charcoal-800 font-medium">Tue – Sun 5:30 PM – 10:30 PM</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Dress Code</span>
                  <span className="text-charcoal-800 font-medium">Sophisticated / Smart Elegant</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Sommelier Selection</span>
                  <span className="text-charcoal-800 font-medium">Over 650 Cellar Bottles</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link href="/guest/dining">
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Explore In-Room Dining Ordering (Guest Portal)
                </Button>
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl overflow-hidden border border-ivory-300 shadow-sm mb-12 grid grid-cols-1 lg:grid-cols-2">
          <div className="relative aspect-[16/10] lg:aspect-auto bg-navy-950 overflow-hidden">
            <img
              src="/images/lounge/lounge-main.svg"
              alt="The Gilded Obsidian Lounge Bar"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 text-ivory-100">
              <Badge variant="gold" size="sm" className="mb-2">Head Mixologist Julian Montgomery</Badge>
              <h3 className="font-serif text-2xl font-bold">Artisan Cocktails &amp; Rare Spirits</h3>
              <p className="text-xs text-ivory-300 mt-1">Midnight velvet booths • Live acoustic jazz nightly</p>
            </div>
          </div>

          <div className="p-8 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-gold-700 uppercase tracking-widest">
                <Sparkles className="w-4 h-4" />
                <span>Evening Sanctuary</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal-900">
                The Gilded Obsidian Cocktail Salon
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                Hidden behind discreet bronze doors on the lobby mezzanine, The Gilded Obsidian offers an intimate escape. Handcrafted crystal glassware, hand-carved ice spheres, and rare single-cask Japanese whiskeys curate an intoxicating evening ambiance.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-ivory-200 text-xs">
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Aperitivo &amp; Cocktails</span>
                  <span className="text-charcoal-800 font-medium">Daily 4:00 PM – 2:00 AM</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Live Acoustic Jazz</span>
                  <span className="text-charcoal-800 font-medium">Thu – Sat 8:00 PM – Midnight</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Open Tabs</span>
                  <span className="text-charcoal-800 font-medium">Room Charge &amp; Tab Settle</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Private VIP Booths</span>
                  <span className="text-charcoal-800 font-medium">Reservations available</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link href="/guest/lounge">
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Explore Lounge Bar Ordering (Guest Portal)
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Category Pills Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              selectedCategory === category
                ? 'bg-navy-900 text-ivory-50 shadow-sm'
                : 'bg-white text-charcoal-700 border border-ivory-300 hover:bg-ivory-200'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Menu Item Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredItems.map((item) => (
          <Card key={item.id} hoverEffect className="p-6 flex flex-col justify-between border-ivory-300 bg-white">
            <div>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <span className="text-[10px] font-mono font-bold text-gold-700 uppercase tracking-wider">
                    {item.category}
                  </span>
                  <h3 className="font-serif text-base font-bold text-charcoal-900 mt-0.5">
                    {item.name}
                  </h3>
                </div>
                <span className="font-serif text-lg font-bold text-gold-700 font-mono shrink-0">
                  {formatCurrency(item.price)}
                </span>
              </div>

              <p className="text-xs text-charcoal-600 leading-relaxed font-light">
                {item.description}
              </p>

              {item.recipeIngredients && item.recipeIngredients.length > 0 && (
                <div className="mt-3 pt-2 border-t border-ivory-100 flex flex-wrap gap-1 text-[10px] text-charcoal-500">
                  <span className="font-medium text-charcoal-700">Ingredients:</span>
                  {item.recipeIngredients.map((ing) => ing.inventoryItemName).join(', ')}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-ivory-200 mt-4 flex items-center justify-between text-xs text-charcoal-500">
              <span className="flex items-center gap-1 text-[11px]">
                <Clock className="w-3.5 h-3.5 text-gold-600" />
                ~{item.preparationTimeMinutes} min preparation
              </span>
              <Badge variant={item.isAvailable ? 'success' : 'outline'} size="sm">
                {item.isAvailable ? 'Available' : 'Sold Out'}
              </Badge>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
