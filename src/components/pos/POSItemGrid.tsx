'use client';

import React, { useState, useMemo } from 'react';
import { Search, Plus, Clock, Utensils, GlassWater, Check } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/formatters';
import type { MenuItem } from '@/store/types';

export interface POSItemGridProps {
  items: MenuItem[];
  onAddItem: (item: MenuItem) => void;
  cartQuantities?: Record<string, number>;
  department?: 'restaurant' | 'lounge';
}

export const POSItemGrid: React.FC<POSItemGridProps> = ({
  items,
  onAddItem,
  cartQuantities = {},
  department = 'restaurant',
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Extract distinct categories
  const categories = useMemo(() => {
    const cats = Array.from(new Set(items.map((i) => i.category))).filter(Boolean);
    return ['all', ...cats];
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory =
        selectedCategory === 'all' ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [items, selectedCategory, searchQuery]);

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Category Pills & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all capitalize cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#DFB76C] text-[#0A0A0A] font-bold shadow-sm'
                    : 'bg-white text-charcoal-600 border border-ivory-300 hover:bg-[#F4F1EA] hover:text-charcoal-900'
                }`}
              >
                {cat === 'all' ? 'All Items' : cat}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-charcoal-600" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-ivory-300 rounded-xl focus:outline-none focus:border-[#DFB76C]/60 bg-[#18181B] text-charcoal-900 placeholder:text-charcoal-500"
          />
        </div>
      </div>

      {/* Grid of Items */}
      <div className="flex-1 overflow-y-auto pr-1">
        {filteredItems.length === 0 ? (
          <div className="text-center py-12 bg-white/5 rounded-2xl border border-dashed border-ivory-300">
            <Utensils className="w-8 h-8 mx-auto text-charcoal-600 mb-2" />
            <p className="text-xs text-charcoal-600 font-medium">No menu items found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const qtyInCart = cartQuantities[item.id] || 0;
              const isAvailable = item.isAvailable !== false;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (isAvailable) onAddItem(item);
                  }}
                  className={`group relative p-4 rounded-2xl border transition-all text-left flex flex-col justify-between ${
                    !isAvailable
                      ? 'bg-white/5 border-white/5 opacity-50 cursor-not-allowed text-charcoal-600'
                      : 'bg-white border-ivory-300 hover:border-[#DFB76C]/60 hover:shadow-luxury-sm cursor-pointer text-charcoal-900'
                  }`}
                >
                  {/* Top: Category Thumbnail Badge & Prep time */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-[#DFB76C] bg-[#DFB76C]/10 px-2.5 py-1 rounded-lg border border-[#DFB76C]/25 flex items-center gap-1.5">
                        {department === 'lounge' ? (
                          <GlassWater className="w-3 h-3 text-[#DFB76C]" />
                        ) : (
                          <Utensils className="w-3 h-3 text-[#DFB76C]" />
                        )}
                        <span>{item.category}</span>
                      </span>
                      {item.preparationTimeMinutes > 0 && (
                        <span className="text-[11px] text-charcoal-600 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#DFB76C]" />
                          {item.preparationTimeMinutes}m
                        </span>
                      )}
                    </div>

                    <h4 className="font-serif font-bold text-sm text-charcoal-900 group-hover:text-[#DFB76C] transition-colors line-clamp-1">
                      {item.name}
                    </h4>

                    <p className="text-[11px] text-charcoal-600 line-clamp-2 mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  {/* Bottom: Price and Add button */}
                  <div className="mt-3.5 pt-2.5 border-t border-ivory-300 flex items-center justify-between">
                    <span className="font-mono font-bold text-sm text-[#DFB76C]">
                      {formatCurrency(item.price)}
                    </span>

                    {!isAvailable ? (
                      <span className="text-[10px] font-semibold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                        Sold Out
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddItem(item);
                        }}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          qtyInCart > 0
                            ? 'bg-[#DFB76C] text-[#0A0A0A] shadow-xs hover:bg-[#D4AF37]'
                            : 'bg-white/10 hover:bg-[#DFB76C] hover:text-[#0A0A0A] text-charcoal-900 border border-ivory-300'
                        }`}
                      >
                        {qtyInCart > 0 ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{qtyInCart} in ticket</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
