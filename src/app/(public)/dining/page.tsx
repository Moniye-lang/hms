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
        <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
          The Restaurant &amp; Lounge
        </h1>
        <p className="mt-3 text-sm text-[#334155] leading-relaxed font-light">
          Seasonal Nigerian and continental dishes prepared fresh in our kitchen, alongside signature cocktails, mocktails, and small plates in the evening lounge.
        </p>
      </div>

      {/* Department Toggle Pills */}
      <div className="flex justify-center mb-10">
        <div className="inline-flex p-1.5 rounded-2xl bg-white border border-[#E5D8B0] shadow-sm">
          <button
            type="button"
            onClick={() => {
              setActiveTab('restaurant');
              setSelectedCategory('All');
            }}
            className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'restaurant'
                ? 'bg-navy-900 text-ivory-50 shadow-md'
                : 'text-[#334155] hover:text-[#1E293B]'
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
            className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'lounge'
                ? 'bg-navy-900 text-ivory-50 shadow-md'
                : 'text-[#334155] hover:text-[#1E293B]'
              }`}
          >
            <Wine className="w-4 h-4 text-gold-500" />
            <span>The Lounge</span>
          </button>
        </div>
      </div>

      {/* Compact Active Department Strip */}
      {activeTab === 'restaurant' ? (
        <div className="bg-white rounded-2xl border border-[#E5D8B0] shadow-sm p-5 sm:p-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gold-700 uppercase tracking-[0.18em]">
              <Award className="w-3.5 h-3.5" />
              <span>The Restaurant</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
              Nigerian &amp; Continental Dining
            </h2>
            <p className="text-xs text-[#475569]">
              Open 24 Hours &middot; Dine-in &amp; In-Room Delivery &middot; Direct Pay or Charge to Room
            </p>
          </div>
          <Link href="/guest/dining" className="shrink-0">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              Order In-Room Dining
            </Button>
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5D8B0] shadow-sm p-5 sm:p-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gold-700 uppercase tracking-[0.18em]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>The Lounge</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
              Craft Cocktails &amp; Small Plates
            </h2>
            <p className="text-xs text-[#475569]">
              Open 24 Hours &middot; Indoor Booths &amp; Poolside &middot; Room Charge &amp; Open Tabs
            </p>
          </div>
          <Link href="/guest/lounge" className="shrink-0">
            <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              Order from Lounge
            </Button>
          </Link>
        </div>
      )}

      {/* The Seed Pattern: Category Pills Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            className={`min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${selectedCategory === category
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#DFB76C] text-[#0A0A0A] font-bold shadow-md scale-102'
                : 'bg-white text-[#1E293B] border border-[#E5D8B0] hover:bg-gold-50/50 hover:border-gold-300'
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
              className="overflow-hidden flex flex-col justify-between border-[#E5D8B0] bg-white shadow-sm group"
            >
              <div>
                {/* Dish Photography Thumbnail Container */}
                <div className="relative aspect-[16/10] bg-[#1E293B] overflow-hidden">
                  <img
                    src={getItemImage(item)}
                    alt={item.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3">
                    <span className="px-2.5 py-1 rounded-md bg-[#1E293B]/85 backdrop-blur-sm text-gold-400 font-mono text-[10px] font-bold border border-gold-500/30 uppercase tracking-wider">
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
                    <h3 className="font-serif text-base font-bold text-[#1E293B] leading-snug">
                      {item.name}
                    </h3>
                    <span className="font-mono text-base font-bold text-gold-700 shrink-0">
                      {formatCurrency(item.price)}
                    </span>
                  </div>

                  <p className="text-xs text-[#334155] leading-relaxed font-light line-clamp-2">
                    {item.description}
                  </p>

                  {item.recipeIngredients && item.recipeIngredients.length > 0 && (
                    <div className="pt-2 border-t border-ivory-100 flex flex-wrap gap-1 text-[10px] text-[#475569]">
                      <span className="font-medium text-[#1E293B]">Terroir:</span>
                      {item.recipeIngredients.map((ing) => ing.inventoryItemName).join(', ')}
                    </div>
                  )}
                </CardContent>
              </div>

              {/* Card Footer: Prep time & The Seed Quantity Stepper */}
              <div className="px-5 pb-5 pt-3 border-t border-[#E5D8B0]/60 flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] text-[#475569]">
                  <Clock className="w-3.5 h-3.5 text-gold-600" />
                  ~{item.preparationTimeMinutes} min
                </span>

                <div className="flex items-center gap-1.5 bg-[#FBF5DF] rounded-xl p-1 border border-[#E5D8B0]">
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
                  <span className="w-6 text-center text-xs font-bold text-[#1E293B] font-mono">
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
          <div className="bg-[#1E293B] text-ivory-100 rounded-2xl p-4 shadow-2xl border border-gold-500/40 flex items-center justify-between gap-4 backdrop-blur-md">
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
