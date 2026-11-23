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
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all capitalize ${
                  isSelected
                    ? 'bg-charcoal-900 text-gold-400 font-semibold shadow-xs'
                    : 'bg-ivory-200 text-charcoal-600 hover:bg-ivory-300 hover:text-charcoal-900'
                }`}
              >
                {cat === 'all' ? 'All Items' : cat}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-charcoal-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
          />
        </div>
      </div>

      {/* Grid of Items */}
      <div className="flex-1 overflow-y-auto pr-1">
        {filteredItems.length === 0 ? (
          <div className="text-center py-12 bg-ivory-100 rounded-xl border border-dashed border-ivory-300">
            <Utensils className="w-8 h-8 mx-auto text-charcoal-400 mb-2" />
            <p className="text-xs text-charcoal-500 font-medium">No menu items found.</p>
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
                  className={`group relative p-3.5 rounded-xl border transition-all text-left flex flex-col justify-between ${
                    !isAvailable
                      ? 'bg-ivory-100/70 border-ivory-200 opacity-60 cursor-not-allowed'
                      : 'bg-white border-ivory-300 hover:border-gold-500 hover:shadow-md cursor-pointer'
                  }`}
                >
                  {/* Top: Category & Prep time */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-semibold tracking-wider uppercase text-gold-700 bg-gold-50 px-2 py-0.5 rounded-md border border-gold-200/60">
                        {item.category}
                      </span>
                      {item.preparationTimeMinutes > 0 && (
                        <span className="text-[11px] text-charcoal-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.preparationTimeMinutes}m
                        </span>
                      )}
                    </div>

                    <h4 className="font-serif font-semibold text-xs text-charcoal-900 group-hover:text-gold-700 transition-colors line-clamp-1">
                      {item.name}
                    </h4>

                    <p className="text-[11px] text-charcoal-500 line-clamp-2 mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  {/* Bottom: Price and Add button */}
                  <div className="mt-3 pt-2.5 border-t border-ivory-100 flex items-center justify-between">
                    <span className="font-serif font-bold text-sm text-charcoal-900">
                      {formatCurrency(item.price)}
                    </span>

                    {!isAvailable ? (
                      <span className="text-[10px] font-semibold text-danger-600 bg-danger-50 px-2 py-0.5 rounded">
                        Sold Out
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddItem(item);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                          qtyInCart > 0
                            ? 'bg-gold-500 text-white font-semibold shadow-xs hover:bg-gold-600'
                            : 'bg-ivory-200 hover:bg-gold-500 hover:text-white text-charcoal-800'
                        }`}
                      >
                        {qtyInCart > 0 ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>{qtyInCart} in ticket</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" />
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
