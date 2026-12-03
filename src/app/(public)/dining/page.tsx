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
  Plus,
  Minus,
  ShoppingBag,
} from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';

export default function DiningShowcasePage() {
  const [activeTab, setActiveTab] = useState<'restaurant' | 'lounge'>('restaurant');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  // Filter categories
  const currentItems = activeTab === 'restaurant' ? initialRestaurantMenuItems : initialLoungeMenuItems;
  const categories = ['All', ...Array.from(new Set(currentItems.map((item) => item.category)))];

  const filteredItems = currentItems.filter((item) =>
    selectedCategory === 'All' ? true : item.category === selectedCategory
  );

  const getItemImage = (item: (typeof currentItems)[0]) => {
    if (item.imageUrl) return item.imageUrl;
    if (activeTab === 'restaurant') {
      if (item.name.toLowerCase().includes('scallop') || item.category === 'Starters') {
        return '/images/restaurant/scallops.jpg';
      }
      if (item.name.toLowerCase().includes('wagyu') || item.category === 'Mains') {
        return '/images/restaurant/wagyu.jpg';
      }
      return '/images/restaurant/restaurant-main.jpg';
    }
    return '/images/lounge/cocktail.jpg';
  };

  const totalSelectedCount = Object.values(quantities).reduce((acc, qty) => acc + qty, 0);
  const totalSelectedPrice = currentItems.reduce(
    (acc, item) => acc + (quantities[item.id] || 0) * item.price,
    0
  );

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="mb-12 text-center max-w-3xl mx-auto">
        <Badge variant="gold" size="md" className="mb-3">
          <Sparkles className="w-3.5 h-3.5 mr-1 text-gold-600" />
          Restaurant &amp; Lounge
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-bold text-charcoal-900 tracking-tight">
          The Restaurant &amp; Lounge
        </h1>
        <p className="mt-3 text-sm text-charcoal-600 leading-relaxed font-light">
          Seasonal Nigerian and continental dishes prepared fresh in our kitchen, alongside signature cocktails, mocktails, and small plates in the evening lounge.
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
            <span>The Restaurant</span>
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
            <span>The Lounge</span>
          </button>
        </div>
      </div>

      {/* Active Department Spotlight Banner */}
      {activeTab === 'restaurant' ? (
        <div className="bg-[#F4F1EA] rounded-2xl overflow-hidden border border-[#E5E0D5] shadow-luxury mb-12 grid grid-cols-1 lg:grid-cols-2">
          <div className="relative aspect-[16/10] lg:aspect-auto bg-navy-950 overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80"
              alt="The Paramount Restaurant in Ibadan"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 text-ivory-100">
              <Badge variant="gold" size="sm" className="mb-2">Ibadan · Oyo State</Badge>
              <h3 className="text-2xl font-bold text-white">Nigerian &amp; Continental Kitchen</h3>
              <p className="text-xs text-ivory-200 mt-1">Freshly prepared daily &bull; Dine-in &amp; In-Room Service</p>
            </div>
          </div>

          <div className="p-8 sm:p-10 flex flex-col justify-between space-y-6 bg-white">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-gold-700 uppercase tracking-widest">
                <Award className="w-4 h-4" />
                <span>The Restaurant</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-charcoal-900">
                Seasonal Nigerian &amp; Continental Dining
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                Enjoy unhurried breakfasts, business lunches, and candlelit dinners in our main dining room or ordered directly to your room or apartment.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-ivory-200 text-xs">
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Breakfast</span>
                  <span className="text-charcoal-800 font-medium">Daily 6:30 AM – 10:30 AM</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Lunch &amp; Dinner</span>
                  <span className="text-charcoal-800 font-medium">Daily 12:00 PM – 11:00 PM</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Room Delivery</span>
                  <span className="text-charcoal-800 font-medium">All 17 Rooms &amp; Apartments</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Billing</span>
                  <span className="text-charcoal-800 font-medium">Direct Pay or Charge to Room</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link href="/guest/dining">
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Order In-Room Dining (Guest Portal)
                </Button>
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#F4F1EA] rounded-2xl overflow-hidden border border-[#E5E0D5] shadow-luxury mb-12 grid grid-cols-1 lg:grid-cols-2">
          <div className="relative aspect-[16/10] lg:aspect-auto bg-navy-950 overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1000&q=80"
              alt="The Paramount Lounge in Ibadan"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 text-ivory-100">
              <Badge variant="gold" size="sm" className="mb-2">Evening Sanctuary</Badge>
              <h3 className="text-2xl font-bold text-white">Craft Cocktails &amp; Small Plates</h3>
              <p className="text-xs text-ivory-200 mt-1">Quiet booth seating &bull; Poolside &amp; Lounge service</p>
            </div>
          </div>

          <div className="p-8 sm:p-10 flex flex-col justify-between space-y-6 bg-white">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-gold-700 uppercase tracking-widest">
                <Sparkles className="w-4 h-4" />
                <span>The Lounge</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-charcoal-900">
                Calm Evening Cocktails &amp; Conversation
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-light">
                Relax with signature botanical cocktails, fresh mocktails, curated spirits, and light plates in our ground-wing lounge or beside the courtyard pool.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-ivory-200 text-xs">
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Lounge Hours</span>
                  <span className="text-charcoal-800 font-medium">Daily 12:00 PM – 1:00 AM</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Seating</span>
                  <span className="text-charcoal-800 font-medium">Indoor Booths &amp; Poolside</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Open Tabs</span>
                  <span className="text-charcoal-800 font-medium">Room Charge &amp; Tab Settle</span>
                </div>
                <div>
                  <span className="text-charcoal-400 block uppercase text-[10px] font-semibold">Reservations</span>
                  <span className="text-charcoal-800 font-medium">Walk-in &amp; Resident Priority</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link href="/guest/lounge">
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Order from Lounge (Guest Portal)
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* The Seed Pattern: Category Pills Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            className={`min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
              selectedCategory === category
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#DFB76C] text-[#0A0A0A] font-bold shadow-md scale-102'
                : 'bg-white text-charcoal-700 border border-ivory-300 hover:bg-gold-50/50 hover:border-gold-300'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* The Seed Pattern: Dish Photography Cards Grid with Quantity Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {filteredItems.map((item) => {
          const qty = quantities[item.id] || 0;
          return (
            <Card
              key={item.id}
              hoverEffect
              className="overflow-hidden flex flex-col justify-between border-ivory-300 bg-white shadow-sm group"
            >
              <div>
                {/* Dish Photography Thumbnail Container */}
                <div className="relative aspect-[16/10] bg-navy-950 overflow-hidden">
                  <img
                    src={getItemImage(item)}
                    alt={item.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3">
                    <span className="px-2.5 py-1 rounded-md bg-navy-950/85 backdrop-blur-sm text-gold-400 font-mono text-[10px] font-bold border border-gold-500/30 uppercase tracking-wider">
                      {item.category}
                    </span>
                  </div>
                  <div className="absolute top-3 right-3">
                    <Badge variant={item.isAvailable ? 'gold' : 'outline'} size="sm" className="backdrop-blur-md bg-black/60 border-white/20 text-white">
                      {item.isAvailable ? 'Available' : 'Sold Out'}
                    </Badge>
                  </div>
                </div>

                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-serif text-base font-bold text-charcoal-900 leading-snug">
                      {item.name}
                    </h3>
                    <span className="font-mono text-base font-bold text-gold-700 shrink-0">
                      {formatCurrency(item.price)}
                    </span>
                  </div>

                  <p className="text-xs text-charcoal-600 leading-relaxed font-light line-clamp-2">
                    {item.description}
                  </p>

                  {item.recipeIngredients && item.recipeIngredients.length > 0 && (
                    <div className="pt-2 border-t border-ivory-100 flex flex-wrap gap-1 text-[10px] text-charcoal-500">
                      <span className="font-medium text-charcoal-700">Terroir:</span>
                      {item.recipeIngredients.map((ing) => ing.inventoryItemName).join(', ')}
                    </div>
                  )}
                </CardContent>
              </div>

              {/* Card Footer: Prep time & The Seed Quantity Stepper */}
              <div className="px-5 pb-5 pt-3 border-t border-ivory-200 flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] text-charcoal-500">
                  <Clock className="w-3.5 h-3.5 text-gold-600" />
                  ~{item.preparationTimeMinutes} min
                </span>

                <div className="flex items-center gap-1.5 bg-ivory-100 rounded-xl p-1 border border-ivory-300">
                  <button
                    type="button"
                    onClick={() =>
                      setQuantities((prev) => ({
                        ...prev,
                        [item.id]: Math.max(0, (prev[item.id] || 0) - 1),
                      }))
                    }
                    disabled={qty === 0}
                    className="w-7 h-7 rounded-lg bg-white text-charcoal-800 font-bold flex items-center justify-center hover:bg-gold-100 disabled:opacity-30 cursor-pointer shadow-xs"
                    title="Decrease quantity"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold text-charcoal-900 font-mono">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantities((prev) => ({
                        ...prev,
                        [item.id]: (prev[item.id] || 0) + 1,
                      }))
                    }
                    className="w-7 h-7 rounded-lg bg-white text-charcoal-800 font-bold flex items-center justify-center hover:bg-gold-100 cursor-pointer shadow-xs"
                    title="Increase quantity"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Floating Tasting Tray Bar when items are selected */}
      {totalSelectedCount > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 w-full max-w-xl px-4 animate-slide-up">
          <div className="bg-navy-950 text-ivory-100 rounded-2xl p-4 shadow-2xl border border-gold-500/40 flex items-center justify-between gap-4 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gold-500/20 text-gold-400 border border-gold-500/30 flex items-center justify-center font-bold">
                <ShoppingBag className="w-5 h-5 text-gold-400" />
              </div>
              <div>
                <span className="text-xs font-semibold text-ivory-100 block">
                  Tasting Selection ({totalSelectedCount} items)
                </span>
                <span className="text-xs font-mono font-bold text-gold-400">
                  {formatCurrency(totalSelectedPrice)}
                </span>
              </div>
            </div>

            <Link href={activeTab === 'restaurant' ? '/guest/dining' : '/guest/lounge'}>
              <Button
                variant="primary"
                size="sm"
                className="bg-gradient-to-r from-[#D4AF37] to-[#DFB76C] text-charcoal-950 font-bold shadow-md cursor-pointer"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Order in Guest Portal
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
