'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  Loader2,
  Sliders,
} from 'lucide-react';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { LazyImg } from '@/components/ui/LazyImage';
import {
  resolveMenuFromData,
  type MenuOverridesMap,
  type RawDbCategory,
  type RawDbDish,
} from '@/lib/menuOverrides';
import type { MenuCategoryDef, MenuDishItem } from '@/data/menuData';
import { MenuItemCard } from './MenuItemCard';

interface CategoryAisleProps {
  category: MenuCategoryDef;
  items: MenuDishItem[];
  onOpenLightbox: (src: string, title: string) => void;
}

const CategoryAisle: React.FC<CategoryAisleProps> = ({
  category,
  items,
  onOpenLightbox,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);

  const scrollRow = (dir: 'left' | 'right') => {
    const el = rowRef.current;
    if (!el) return;
    const delta = Math.max(280, Math.floor(el.clientWidth * 0.72));
    el.scrollBy({ left: dir === 'right' ? delta : -delta, behavior: 'smooth' });
  };

  return (
    <section
      id={`menu-cat-${category.id}`}
      className="scroll-mt-40 space-y-4"
    >
      {/* Aisle Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37] shrink-0" />
          <h2 className="text-base sm:text-lg font-bold uppercase tracking-[0.14em] text-[#1E293B]">
            {category.name}
          </h2>
          {category.hours && (
            <span className="text-[11px] font-semibold text-[#8E7322] px-2.5 py-0.5 rounded-full bg-[#FBF5DF] border border-[#E5D8B0]">
              {category.hours}
            </span>
          )}
          <span className="text-[11px] font-semibold text-[#475569] px-2.5 py-0.5 rounded-full bg-white border border-[#E5D8B0]">
            {items.length}
          </span>
        </div>

        {/* Desktop Scroll Arrows */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollRow('left')}
            aria-label={`Scroll ${category.name} left`}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#1E293B] border border-[#E5D8B0] hover:border-[#1E293B] text-[#1E293B] hover:text-[#E5C158] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollRow('right')}
            aria-label={`Scroll ${category.name} right`}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#1E293B] border border-[#E5D8B0] hover:border-[#1E293B] text-[#1E293B] hover:text-[#E5C158] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Swipeable Horizontal Snap Row (items-start so cards size dynamically) */}
      <div
        ref={rowRef}
        className="flex items-start gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <MenuItemCard
            key={item.id}
            item={item}
            categoryHours={category.hours}
            onOpenLightbox={onOpenLightbox}
            className="w-[235px] sm:w-[268px] shrink-0 snap-start"
          />
        ))}
      </div>
    </section>
  );
};

export function PublicMenuPage() {
  const [dbCategories, setDbCategories] = useState<RawDbCategory[]>([]);
  const [dbDishes, setDbDishes] = useState<RawDbDish[]>([]);
  const [overrides, setOverrides] = useState<MenuOverridesMap>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Fetch ONCE on page load — NO background polling (preserves CDN cache & origin transfer)
  useEffect(() => {
    let active = true;
    fetch('/api/menu/overrides')
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.categories)) setDbCategories(data.categories as RawDbCategory[]);
        if (Array.isArray(data.dishes)) setDbDishes(data.dishes as RawDbDish[]);
        if (data.overrides && typeof data.overrides === 'object') {
          setOverrides(data.overrides as MenuOverridesMap);
        }
      })
      .catch(() => {
        // Gracefully degrade to static baseline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Back-to-top button visibility after 350px scroll
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 350);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close Lightbox or Drawer on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightbox(null);
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const resolved = useMemo(
    () => resolveMenuFromData({ categories: dbCategories, dishes: dbDishes, overrides }),
    [dbCategories, dbDishes, overrides]
  );

  // Group items by category (Food categories first, then Drink categories; non-empty only)
  const nonEmptyAisles = useMemo(() => {
    const grouped = new Map<string, MenuDishItem[]>();
    for (const item of resolved.items) {
      const list = grouped.get(item.category) || [];
      list.push(item);
      grouped.set(item.category, list);
    }

    return resolved.categories
      .map((cat) => ({
        category: cat,
        items: grouped.get(cat.id) || [],
      }))
      .filter((aisle) => aisle.items.length > 0);
  }, [resolved]);

  const dishAisles = useMemo(
    () => nonEmptyAisles.filter((a) => a.category.group === 'dishes'),
    [nonEmptyAisles]
  );
  const drinkAisles = useMemo(
    () => nonEmptyAisles.filter((a) => a.category.group === 'drinks'),
    [nonEmptyAisles]
  );

  // Set default active pill once aisles load
  useEffect(() => {
    if (!activeCategoryId && nonEmptyAisles.length > 0) {
      setActiveCategoryId(nonEmptyAisles[0].category.id);
    }
  }, [nonEmptyAisles, activeCategoryId]);

  // Auto-scroll active category pill into view smoothly
  useEffect(() => {
    const btn = pillRefs.current[activeCategoryId];
    if (btn) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeCategoryId]);

  const trimmedQuery = searchQuery.trim();
  const isSearchMode = trimmedQuery.length > 0;

  const searchResults = useMemo(() => {
    if (!isSearchMode) return [];
    const q = trimmedQuery.toLowerCase();
    return resolved.items.filter((item) => {
      const catName = resolved.categoryMap[item.category]?.name || '';
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q)
      );
    });
  }, [isSearchMode, trimmedQuery, resolved]);

  const jumpToCategory = (catId: string) => {
    setSearchQuery('');
    setActiveCategoryId(catId);
    setDrawerOpen(false);
    requestAnimationFrame(() => {
      const el = document.getElementById(`menu-cat-${catId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#FDF8E7] text-[#1E293B] font-sans">
      {/* 1. Luxury Navy Announcement Marquee Ticker */}
      <div className="bg-[#1E293B] border-b border-[#D4AF37]/30 overflow-hidden py-2.5">
        <div className="animate-menu-marquee text-[11px] uppercase tracking-[0.22em] text-[#E5C158] font-semibold whitespace-nowrap">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 pr-8">
              <span>Elewuro, Akobo, Ibadan</span>
              <span className="text-[#E5C158]/40">&bull;</span>
              <span>All Prices in Nigerian Naira (₦)</span>
              <span className="text-[#E5C158]/40">&bull;</span>
              <span>Freshly Prepared to Order · Open 24 Hours</span>
              <span className="text-[#E5C158]/40">&bull;</span>
              <span>Room Charge Available for Hotel Guests</span>
              <span className="text-[#E5C158]/40">&bull;</span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Hero & Live Search Banner (Matches Rooms & Suites Spacing & Typography) */}
      <section className="pt-12 pb-6 px-4 sm:px-6 lg:px-8 bg-[#FDF8E7] border-b border-[#E5D8B0]">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
            Elewuro, Akobo, Ibadan
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
            Restaurant &amp; Lounge Menu
          </h1>
          <p className="text-sm sm:text-base text-[#334155] leading-relaxed font-light max-w-2xl mx-auto">
            Freshly prepared Nigerian classics, continental dishes, grills, cocktails, wines, and fine spirits served 24 hours.
          </p>

          {/* Search Bar + Category Drawer Button */}
          <div className="pt-3 max-w-2xl mx-auto flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gold-700 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes, drinks, cocktails, soups, or categories..."
                className="w-full min-h-[46px] pl-11 pr-10 py-2.5 rounded-full bg-white border border-[#E5D8B0] focus:border-[#D4AF37] text-sm text-[#1E293B] placeholder:text-[#64748B] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-[#475569] hover:text-[#1E293B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu categories drawer"
              className="min-h-[46px] px-4 py-2.5 rounded-full bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] border border-[#1E293B] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer shrink-0"
            >
              <Sliders className="w-4 h-4" />
              <span className="hidden sm:inline">Categories</span>
            </button>
          </div>
        </div>

        {/* Horizontally Scrollable CategoryNav Pills */}
        {nonEmptyAisles.length > 0 && (
          <div className="max-w-7xl mx-auto mt-8">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {nonEmptyAisles.map(({ category, items }) => {
                const isActive = !isSearchMode && activeCategoryId === category.id;
                return (
                  <button
                    key={category.id}
                    ref={(el) => {
                      pillRefs.current[category.id] = el;
                    }}
                    type="button"
                    onClick={() => jumpToCategory(category.id)}
                    className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 border ${
                      isActive
                        ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B] shadow-sm'
                        : 'bg-[#FBF5DF] text-[#1E293B] border-[#E5D8B0] hover:bg-white hover:border-[#D4AF37]'
                    }`}
                  >
                    <span>{category.name}</span>
                    <span
                      className={`ml-1.5 text-[11px] ${
                        isActive ? 'text-[#E5C158]' : 'text-[#64748B]'
                      }`}
                    >
                      ({items.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Main Content — Browse Mode (Horizontal Aisles) OR Search Mode (1->4 Grid) */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#475569]">
            <Loader2 className="w-7 h-7 animate-spin text-gold-700" />
            <p className="text-xs uppercase tracking-[0.2em] font-semibold">
              Loading Paramount Menu...
            </p>
          </div>
        ) : isSearchMode ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5D8B0]">
              <p className="text-xs sm:text-sm text-[#334155]">
                Showing <strong className="text-[#1E293B]">{searchResults.length}</strong>{' '}
                {searchResults.length === 1 ? 'result' : 'results'} for{' '}
                <span className="text-[#1E293B] font-bold">&ldquo;{trimmedQuery}&rdquo;</span>
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-xl bg-[#FBF5DF] hover:bg-white border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] cursor-pointer transition-colors"
              >
                Clear Search
              </button>
            </div>

            {searchResults.length === 0 ? (
              <div className="py-16 text-center space-y-2 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0]">
                <p className="text-base font-bold text-[#1E293B]">
                  No matching dishes or drinks
                </p>
                <p className="text-xs text-[#475569]">
                  Try another keyword like &ldquo;Rice&rdquo;, &ldquo;Mojito&rdquo;, &ldquo;Asun&rdquo;, or &ldquo;Whiskey&rdquo;.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-start">
                {searchResults.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    categoryHours={resolved.categoryMap[item.category]?.hours}
                    onOpenLightbox={(src, title) => setLightbox({ src, title })}
                  />
                ))}
              </div>
            )}
          </div>
        ) : nonEmptyAisles.length === 0 ? (
          <div className="py-20 text-center space-y-2 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0]">
            <p className="text-base font-bold text-[#1E293B]">Menu is currently being updated</p>
            <p className="text-xs text-[#475569]">
              Please check back shortly or contact our 24-hour front desk.
            </p>
          </div>
        ) : (
          <div className="space-y-14">
            {/* Food / Dishes Aisles First */}
            {dishAisles.length > 0 && (
              <div className="space-y-10">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-700">
                    Dishes &amp; Kitchen
                  </span>
                  <div className="h-px flex-1 bg-[#E5D8B0]" />
                </div>
                {dishAisles.map(({ category, items }) => (
                  <CategoryAisle
                    key={category.id}
                    category={category}
                    items={items}
                    onOpenLightbox={(src, title) => setLightbox({ src, title })}
                  />
                ))}
              </div>
            )}

            {/* Drink Aisles Second */}
            {drinkAisles.length > 0 && (
              <div className="space-y-10 pt-2">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-700">
                    Drinks &amp; Bar
                  </span>
                  <div className="h-px flex-1 bg-[#E5D8B0]" />
                </div>
                {drinkAisles.map(({ category, items }) => (
                  <CategoryAisle
                    key={category.id}
                    category={category}
                    items={items}
                    onOpenLightbox={(src, title) => setLightbox({ src, title })}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Main Site Luxury Footer */}
      <PublicFooter />

      {/* Slide-In CategoryDrawer (Warm Ivory Theme) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#1E293B]/50 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-80 max-w-[88vw] h-full bg-[#FDF8E7] border-l border-[#E5D8B0] flex flex-col shadow-2xl">
            <div className="p-5 border-b border-[#E5D8B0] bg-[#FBF5DF] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-700">
                  Menu Aisles
                </p>
                <p className="text-base font-bold text-[#1E293B]">Browse Categories</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu drawer"
                className="p-2 rounded-lg border border-[#E5D8B0] bg-white text-[#1E293B] hover:bg-[#FBF5DF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {dishAisles.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-700">
                    Dishes &amp; Kitchen
                  </p>
                  {dishAisles.map(({ category, items }) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => jumpToCategory(category.id)}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                        activeCategoryId === category.id
                          ? 'bg-[#1E293B] text-[#FDF8E7]'
                          : 'text-[#1E293B] hover:bg-[#FBF5DF]'
                      }`}
                    >
                      <span>{category.name}</span>
                      <span
                        className={`text-[11px] ${
                          activeCategoryId === category.id ? 'text-[#E5C158]' : 'text-[#64748B]'
                        }`}
                      >
                        {items.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {drinkAisles.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-700">
                    Drinks &amp; Bar
                  </p>
                  {drinkAisles.map(({ category, items }) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => jumpToCategory(category.id)}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                        activeCategoryId === category.id
                          ? 'bg-[#1E293B] text-[#FDF8E7]'
                          : 'text-[#1E293B] hover:bg-[#FBF5DF]'
                      }`}
                    >
                      <span>{category.name}</span>
                      <span
                        className={`text-[11px] ${
                          activeCategoryId === category.id ? 'text-[#E5C158]' : 'text-[#64748B]'
                        }`}
                      >
                        {items.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 bg-[#0F172A]/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#1E293B] border border-[#E5C158]/50 text-[#E5C158] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl max-h-[82vh] w-full flex flex-col items-center gap-3 cursor-default"
          >
            <LazyImg
              bare
              src={lightbox.src}
              alt={lightbox.title}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] max-w-full rounded-2xl border-2 border-[#E5C158]/50 object-contain shadow-2xl"
            />
            <p className="text-sm font-semibold text-[#FDF8E7] text-center">{lightbox.title}</p>
          </div>
        </div>
      )}

      {/* Floating Back-to-Top Button (appears after 350px scroll) */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          className="fixed bottom-6 right-5 z-40 w-11 h-11 rounded-full bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] border border-[#D4AF37]/50 shadow-lg flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
