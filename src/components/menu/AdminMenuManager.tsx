'use client';

import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { LazyImg } from '@/components/ui/LazyImage';
import {
  Search,
  Plus,
  Trash2,
  X,
  Check,
  AlertCircle,
  Loader2,
  RotateCcw,
  ChevronUp,
  ChevronDown,
  ArrowRight,
  Sliders,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_CATEGORY_ORDER,
  DEFAULT_MENU_CATEGORIES,
  type MenuDishItem,
  type MenuGroup,
} from '@/data/menuData';
import {
  resolveMenuFromData,
  type MenuOverridesMap,
  type RawDbCategory,
  type RawDbDish,
} from '@/lib/menuOverrides';

const PENDING_QUEUE_STORAGE_KEY = 'paramount_menu_pending_queue_v1';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed' | 'local';
type ImageFilter = 'all' | 'no_image' | 'with_image' | 'dual' | 'removed';
type MainGroupFilter = 'all' | 'dishes' | 'drinks';

function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
}

function generateDishId(category: string): string {
  const prefix = (category.replace(/[^a-z0-9]/gi, '').slice(0, 4) || 'dish').toLowerCase();
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function shouldAutoExpandImage2(item: MenuDishItem): boolean {
  if (item.image2 && item.image2.trim()) return true;
  const combined = `${item.name} ${item.description}`;
  return /\bor\b|\//i.test(combined);
}

/**
 * Compresses a local file aggressively to <= 360px JPEG (per architecture rules)
 * so temporary uploads never bloat MongoDB or hit Vercel payload limits.
 */
async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxSide = 360;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unsupported'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function readPendingQueue(): Record<string, string | null> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PENDING_QUEUE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string | null>;
    }
  } catch {
    // ignore corrupt localStorage
  }
  return {};
}

function writePendingQueue(queue: Record<string, string | null>): void {
  if (typeof window === 'undefined') return;
  try {
    if (Object.keys(queue).length === 0) {
      localStorage.removeItem(PENDING_QUEUE_STORAGE_KEY);
    } else {
      localStorage.setItem(PENDING_QUEUE_STORAGE_KEY, JSON.stringify(queue));
    }
  } catch {
    // ignore quota errors
  }
}

export function AdminMenuManager() {
  const isAdmin = useHotelStore((s) => s.currentRole === 'owner_admin');
  const [dbCategories, setDbCategories] = useState<RawDbCategory[]>([]);
  const [dbDishes, setDbDishes] = useState<RawDbDish[]>([]);
  const [serverOverrides, setServerOverrides] = useState<MenuOverridesMap>({});
  const [dirtyQueue, setDirtyQueue] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);
  const [dbSource, setDbSource] = useState<'primary' | 'backup' | 'local'>('primary');

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [saveError, setSaveError] = useState<string>('');
  const [saveWarning, setSaveWarning] = useState<string>('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [imageFilter, setImageFilter] = useState<ImageFilter>('all');
  const [groupFilter, setGroupFilter] = useState<MainGroupFilter>('all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');

  // UI interactions
  const [backupMenuOpen, setBackupMenuOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedImg2Ids, setExpandedImg2Ids] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  // Modals
  const [addDishOpen, setAddDishOpen] = useState(false);
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState('');

  // Add Dish Modal form
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('continental');
  const [newTimeNote, setNewTimeNote] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newPriceRange, setNewPriceRange] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newImage, setNewImage] = useState('');

  // Manage Categories Modal form + drag state
  const [catName, setCatName] = useState('');
  const [catGroup, setCatGroup] = useState<MenuGroup>('dishes');
  const [catHours, setCatHours] = useState('');
  const [draggedCatId, setDraggedCatId] = useState<string | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Track latest dirtyQueue in ref so in-flight save clears ONLY unchanged keys
  const dirtyQueueRef = useRef<Record<string, string | null>>({});
  useEffect(() => {
    dirtyQueueRef.current = dirtyQueue;
  }, [dirtyQueue]);

  // 1. Load fresh DB state (?fresh=1) and restore any durable pending edits
  const loadFreshFromServer = useCallback(async () => {
    setLoading(true);
    try {
      const pending = readPendingQueue();
      if (Object.keys(pending).length > 0) {
        setDirtyQueue(pending);
      }

      const res = await fetch('/api/menu/overrides?fresh=1', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data) {
        if (Array.isArray(data.categories)) setDbCategories(data.categories as RawDbCategory[]);
        if (Array.isArray(data.dishes)) setDbDishes(data.dishes as RawDbDish[]);
        if (data.overrides && typeof data.overrides === 'object') {
          setServerOverrides(data.overrides as MenuOverridesMap);
        }
        if (data.source === 'local') {
          setDbSource('local');
          setSaveStatus('local');
        } else {
          setDbSource(data.source || 'primary');
        }
      }
    } catch {
      setSaveError('Could not load live menu database. Showing queued local edits.');
      setSaveStatus('failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFreshFromServer();
  }, [loadFreshFromServer]);

  // Close Lightbox on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightbox(null);
        setBackupMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Effective overrides = DB truth + local pending dirty keys
  const effectiveOverrides = useMemo<MenuOverridesMap>(() => {
    const merged: MenuOverridesMap = { ...serverOverrides };
    for (const [k, v] of Object.entries(dirtyQueue)) {
      if (v === null) delete merged[k];
      else merged[k] = v;
    }
    return merged;
  }, [serverOverrides, dirtyQueue]);

  const resolved = useMemo(
    () =>
      resolveMenuFromData({
        categories: dbCategories,
        dishes: dbDishes,
        overrides: effectiveOverrides,
      }),
    [dbCategories, dbDishes, effectiveOverrides]
  );

  // Stage atomic dirty key updates immediately into state + durable localStorage queue
  const queueUpdates = useCallback((updates: Record<string, string | null>) => {
    setDirtyQueue((prev) => {
      const next = { ...prev, ...updates };
      writePendingQueue(next);
      return next;
    });
    setSaveError('');
  }, []);

  const dirtyCount = Object.keys(dirtyQueue).length;

  // Save ONLY dirty keys atomically — never replaceAll, never wipe newer in-flight edits
  const handleSaveAll = useCallback(async () => {
    const snapshot: Record<string, string | null> = { ...dirtyQueueRef.current };
    const keys = Object.keys(snapshot);
    if (keys.length === 0) return;

    setSaveStatus('saving');
    setSaveError('');
    setSaveWarning('');

    try {
      const res = await fetch('/api/menu/overrides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates: snapshot }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setSaveStatus('failed');
        setSaveError(
          data.error ||
            (res.status === 401
              ? 'Admin session expired. Sign in again — your edits remain safely queued.'
              : `Save failed (HTTP ${res.status}). Your edits remain safely queued.`)
        );
        return;
      }

      // Apply saved snapshot to serverOverrides
      setServerOverrides((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(snapshot)) {
          if (v === null) delete next[k];
          else next[k] = v;
        }
        return next;
      });

      // Only clear keys whose current pending value still strictly matches the value just sent
      setDirtyQueue((prev) => {
        const remaining: Record<string, string | null> = {};
        for (const [k, currentVal] of Object.entries(prev)) {
          if (!Object.prototype.hasOwnProperty.call(snapshot, k) || currentVal !== snapshot[k]) {
            remaining[k] = currentVal;
          }
        }
        writePendingQueue(remaining);
        return remaining;
      });

      const nowStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      setLastSavedTime(nowStr);

      if (data.warning) {
        setSaveWarning(data.warning);
        setSaveStatus(data.primaryOk === false && data.backupOk === null ? 'local' : 'saved');
      } else {
        setSaveStatus('saved');
      }
    } catch {
      setSaveStatus('failed');
      setSaveError('Network error while saving. Your edits remain safely queued in this browser.');
    }
  }, []);

  // Category & Dish counts
  const categoryItemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of resolved.items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [resolved.items]);

  const groupCounts = useMemo(() => {
    let dishes = 0;
    let drinks = 0;
    for (const item of resolved.items) {
      const cat = resolved.categoryMap[item.category];
      if (cat?.group === 'drinks') drinks += 1;
      else dishes += 1;
    }
    return { all: resolved.items.length, dishes, drinks };
  }, [resolved.items, resolved.categoryMap]);

  const visibleSubCategories = useMemo(() => {
    if (groupFilter === 'all') return resolved.categories;
    return resolved.categories.filter((c) => c.group === groupFilter);
  }, [resolved.categories, groupFilter]);

  // Filtered editable dish cards
  const filteredDishes = useMemo(() => {
    const pool = imageFilter === 'removed' ? resolved.deletedItems : resolved.items;
    const q = searchQuery.trim().toLowerCase();

    return pool.filter((item) => {
      const cat = resolved.categoryMap[item.category];
      if (groupFilter !== 'all' && cat?.group !== groupFilter) return false;
      if (subCategoryFilter !== 'all' && item.category !== subCategoryFilter) return false;

      if (imageFilter === 'no_image' && (item.image || item.image2)) return false;
      if (imageFilter === 'with_image' && !item.image && !item.image2) return false;
      if (imageFilter === 'dual' && !(item.image && item.image2)) return false;

      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (cat?.name || '').toLowerCase().includes(q)
      );
    });
  }, [resolved, imageFilter, groupFilter, subCategoryFilter, searchQuery]);

  // Item actions
  const handleAddDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = generateDishId(newCategory);
    const parsedPrice = newPrice.trim() ? Number(newPrice.replace(/[₦,\s]/g, '')) : null;
    const payload = {
      id,
      category: newCategory,
      name: newName.trim(),
      description: newDescription.trim(),
      price: parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
      priceRange: newPriceRange.trim() || undefined,
      image: newImage.trim(),
      image2: '',
      timeNote: newTimeNote.trim() || undefined,
    };

    const updates: Record<string, string | null> = {
      [`__item__${id}`]: JSON.stringify(payload),
    };
    if (newImage.trim()) updates[id] = newImage.trim();

    queueUpdates(updates);
    setNewName('');
    setNewTimeNote('');
    setNewPrice('');
    setNewPriceRange('');
    setNewDescription('');
    setNewImage('');
    setAddDishOpen(false);
  };

  const handleResetDish = (id: string) => {
    queueUpdates({
      [id]: null,
      [`${id}_2`]: null,
      [`${id}__name`]: null,
      [`${id}__price`]: null,
      [`${id}__priceRange`]: null,
      [`${id}__description`]: null,
      [`${id}__category`]: null,
      [`${id}__time`]: null,
    });
  };

  const handleDeleteDish = (id: string) => {
    queueUpdates({ [`__del_item__${id}`]: '1' });
    setConfirmDeleteId(null);
  };

  const handleRestoreDish = (id: string) => {
    queueUpdates({ [`__del_item__${id}`]: '' });
  };

  const handleUploadImage = async (itemId: string, fieldKey: string, file?: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      queueUpdates({ [fieldKey]: dataUrl });
    } catch {
      setSaveError(`Could not compress uploaded image for ${itemId}.`);
    }
  };

  const handlePasteUrl = async (fieldKey: string) => {
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) queueUpdates({ [fieldKey]: text.trim() });
    } catch {
      // Clipboard blocked by browser
    }
  };

  // Category actions
  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = catName.trim();
    if (!cleanName) return;
    const id = slugifyId(cleanName) || `cat-${Date.now().toString(36)}`;
    const newCatObj = {
      id,
      name: cleanName,
      group: catGroup,
      hours: catHours.trim() || undefined,
    };
    const nextOrder = [
      ...resolved.categories.map((c) => c.id).filter((x) => x !== id),
      id,
    ];
    queueUpdates({
      [`__cat__${id}`]: JSON.stringify(newCatObj),
      [`__cat_group__${id}`]: catGroup,
      [`__del_cat__${id}`]: '',
      __category_order: JSON.stringify(nextOrder),
    });
    setCatName('');
    setCatHours('');
  };

  const reorderCategory = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const order = resolved.categories.map((c) => c.id);
    const fromIdx = order.indexOf(fromId);
    const toIdx = order.indexOf(toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = order.splice(fromIdx, 1);
    order.splice(toIdx, 0, moved);
    queueUpdates({ __category_order: JSON.stringify(order) });
  };

  const stepCategory = (catId: string, delta: -1 | 1) => {
    const order = resolved.categories.map((c) => c.id);
    const idx = order.indexOf(catId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= order.length) return;
    [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
    queueUpdates({ __category_order: JSON.stringify(order) });
  };

  const toggleCategoryGroup = (catId: string, current: MenuGroup) => {
    const next: MenuGroup = current === 'dishes' ? 'drinks' : 'dishes';
    queueUpdates({ [`__cat_group__${catId}`]: next });
  };

  // Backup / Export / Import
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(effectiveOverrides, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paramount-menu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMenuOpen(false);
  };

  const handleDownloadMenuDataTs = () => {
    const content = `// Generated snapshot from Paramount Place Menu Manager (${new Date().toISOString()})\nexport const EXPORTED_MENU_CATEGORIES = ${JSON.stringify(
      resolved.categories,
      null,
      2
    )};\n\nexport const EXPORTED_MENU_ITEMS = ${JSON.stringify(resolved.items, null, 2)};\n`;
    const blob = new Blob([content], { type: 'text/typescript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'menuData.snapshot.ts';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMenuOpen(false);
  };

  const handleApplyImportJson = () => {
    setImportError('');
    try {
      const parsed = JSON.parse(importJsonText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setImportError('JSON must be a key-value overrides object.');
        return;
      }
      const updates: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (v === null) updates[k] = null;
        else if (typeof v === 'string') updates[k] = v;
        else updates[k] = JSON.stringify(v);
      }
      queueUpdates(updates);
      setImportJsonText('');
      setImportModalOpen(false);
    } catch {
      setImportError('Invalid JSON format. Please check syntax and try again.');
    }
  };

  const showUnsavedBanner = saveStatus === 'failed' || (dirtyCount > 0 && !loading);

  return (
    <div className="space-y-6 font-sans text-[#1E293B]">
      {/* Page Header & Sticky Action Bar */}
      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-4 bg-[#FDF8E7]/95 backdrop-blur-md border-b border-[#E5D8B0]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Title & Live Status Pill */}
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
              Culinary &amp; Bar Operations
            </span>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-[#1E293B] tracking-tight">
                Menu Manager
              </h1>

              {saveStatus === 'saving' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FBF5DF] text-[#8E7322] border border-[#D4AF37]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Saving...</span>
                </span>
              ) : saveStatus === 'failed' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-300">
                  <AlertCircle className="w-3 h-3" />
                  <span>Save failed</span>
                </span>
              ) : saveStatus === 'local' || dbSource === 'local' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                  <span>Local only</span>
                </span>
              ) : saveStatus === 'saved' && lastSavedTime ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <Check className="w-3 h-3" />
                  <span>Saved {lastSavedTime}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <span>Live DB</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#475569] font-mono">
              paramount.dishes · {resolved.items.length} active dishes · {resolved.categories.length} categories
            </p>
          </div>

          {/* Right: Save All, Accounts, Backup Dropdown, View Menu */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={dirtyCount === 0 || saveStatus === 'saving'}
              onClick={() => void handleSaveAll()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] disabled:opacity-45 text-[#E5C158] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              {saveStatus === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>Save All{dirtyCount > 0 ? ` (${dirtyCount})` : ''}</span>
            </button>

            {isAdmin && (
              <Link
                href="/admin/staff"
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#FBF5DF] border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] inline-flex items-center gap-1.5 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-gold-700" />
                <span>Accounts</span>
              </Link>
            )}

            {/* Backup Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBackupMenuOpen((p) => !p)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#FBF5DF] border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 text-gold-700" />
                <span>Backup</span>
              </button>

              {backupMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setBackupMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-52 z-30 rounded-xl bg-white border border-[#E5D8B0] shadow-xl py-1.5 text-xs">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="w-full px-3.5 py-2 text-left text-[#1E293B] hover:bg-[#FBF5DF] font-medium cursor-pointer"
                    >
                      Export JSON Backup
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBackupMenuOpen(false);
                        setImportModalOpen(true);
                      }}
                      className="w-full px-3.5 py-2 text-left text-[#1E293B] hover:bg-[#FBF5DF] font-medium cursor-pointer"
                    >
                      Import JSON Overrides
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMenuDataTs}
                      className="w-full px-3.5 py-2 text-left text-[#1E293B] hover:bg-[#FBF5DF] font-medium cursor-pointer"
                    >
                      Download menuData.ts
                    </button>
                    <div className="my-1 border-t border-[#E5D8B0]" />
                    <button
                      type="button"
                      onClick={() => {
                        setBackupMenuOpen(false);
                        void loadFreshFromServer();
                      }}
                      className="w-full px-3.5 py-2 text-left text-[#8E7322] font-semibold hover:bg-[#FBF5DF] flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reload Fresh from DB</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <Link
              href="/menu"
              target="_blank"
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FBF5DF] hover:bg-[#D4AF37] border border-[#E5D8B0] hover:border-[#D4AF37] text-xs font-bold text-[#1E293B] inline-flex items-center gap-1 transition-colors"
            >
              <span>View Menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Unsaved Fail-Safe Banner */}
      {showUnsavedBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
            saveStatus === 'failed'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {saveError ||
                `You have ${dirtyCount} unsaved change${dirtyCount === 1 ? '' : 's'} safely queued in this browser.`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSaveAll()}
              className="px-3 py-1.5 rounded-lg bg-[#1E293B] text-[#E5C158] font-bold cursor-pointer"
            >
              Retry Save
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E5D8B0] text-[#1E293B] font-semibold cursor-pointer"
            >
              Download Backup
            </button>
          </div>
        </div>
      )}

      {saveWarning && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between gap-2">
          <span>{saveWarning}</span>
          <button
            type="button"
            onClick={() => setSaveWarning('')}
            className="p-1 hover:text-amber-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter & Control Toolbar */}
      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-5 space-y-4">
        {/* Row 1: Search + Image Status Pills + Add Dish + Categories */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gold-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by dish name, ID, or category..."
              className="w-full min-h-[42px] pl-10 pr-8 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] focus:border-[#D4AF37] text-xs sm:text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#1E293B] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'no_image', label: 'No Image' },
                { id: 'with_image', label: 'With Image' },
                { id: 'dual', label: 'Dual' },
                ...(resolved.deletedItems.length > 0
                  ? [{ id: 'removed', label: `Removed (${resolved.deletedItems.length})` }]
                  : []),
              ] as Array<{ id: ImageFilter; label: string }>
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setImageFilter(pill.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  imageFilter === pill.id
                    ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B]'
                    : 'bg-white text-[#1E293B] border-[#E5D8B0] hover:border-[#D4AF37]'
                }`}
              >
                {pill.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                if (subCategoryFilter !== 'all') setNewCategory(subCategoryFilter);
                setAddDishOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Dish</span>
            </button>

            <button
              type="button"
              onClick={() => setManageCatsOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#FDF8E7] border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] cursor-pointer"
            >
              Categories ({resolved.categories.length})
            </button>
          </div>
        </div>

        {/* Row 2: 2 Main Groups (All / Dishes / Drinks) + Sub-Category Pills */}
        <div className="pt-3 border-t border-[#E5D8B0] space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All', count: groupCounts.all },
                { id: 'dishes', label: 'Dishes', count: groupCounts.dishes },
                { id: 'drinks', label: 'Drinks', count: groupCounts.drinks },
              ] as Array<{ id: MainGroupFilter; label: string; count: number }>
            ).map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => {
                  setGroupFilter(grp.id);
                  setSubCategoryFilter('all');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  groupFilter === grp.id
                    ? 'bg-[#1E293B] text-[#E5C158] border-[#1E293B]'
                    : 'bg-white text-[#1E293B] border-[#E5D8B0] hover:border-[#D4AF37]'
                }`}
              >
                {grp.label}{' '}
                <span className="font-mono text-[11px] opacity-80">({grp.count})</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setSubCategoryFilter('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border cursor-pointer ${
                subCategoryFilter === 'all'
                  ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B]'
                  : 'bg-white text-[#475569] border-[#E5D8B0] hover:text-[#1E293B]'
              }`}
            >
              All Sub-Categories
            </button>
            {visibleSubCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSubCategoryFilter(cat.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border cursor-pointer ${
                  subCategoryFilter === cat.id
                    ? 'bg-[#1E293B] text-[#FDF8E7] border-[#1E293B]'
                    : 'bg-white text-[#475569] border-[#E5D8B0] hover:text-[#1E293B]'
                }`}
              >
                {cat.name}{' '}
                <span className="font-mono opacity-75">({categoryItemCounts[cat.id] || 0})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2-Column Editable Dish Cards */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#475569]">
          <Loader2 className="w-6 h-6 animate-spin text-gold-700" />
          <span className="text-xs font-medium">Loading live menu records...</span>
        </div>
      ) : filteredDishes.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-2">
          <p className="text-sm font-bold text-[#1E293B]">No dishes match this filter</p>
          <p className="text-xs text-[#475569]">
            Try clearing your search or click &ldquo;+ Add Dish&rdquo; to create a new menu item.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {filteredDishes.map((item) => {
            const isCustom = resolved.customItemIds.has(item.id);
            const isModified = resolved.modifiedItemIds.has(item.id);
            const isRemoved = imageFilter === 'removed';
            const showImg2Field =
              expandedImg2Ids[item.id] ?? shouldAutoExpandImage2(item);
            const img1 = (item.image || '').trim();
            const img2 = (item.image2 || '').trim();

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white border border-[#E5D8B0] shadow-xs p-4 space-y-3.5"
              >
                {/* Top Meta Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5D8B0]/80">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FBF5DF] border border-[#E5D8B0] text-[#1E293B]">
                      {item.id}
                    </span>

                    <select
                      value={item.category}
                      onChange={(e) =>
                        queueUpdates({ [`${item.id}__category`]: e.target.value })
                      }
                      aria-label={`Category for ${item.name}`}
                      className="px-2 py-1 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] text-[11px] font-medium text-[#1E293B] focus:outline-none focus:border-[#D4AF37]"
                    >
                      {resolved.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    {isCustom && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#1E293B] text-[#E5C158]">
                        Added
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!isRemoved && isModified && (
                      <button
                        type="button"
                        onClick={() => handleResetDish(item.id)}
                        className="text-[11px] font-semibold text-[#475569] hover:text-[#8E7322] cursor-pointer"
                      >
                        Reset
                      </button>
                    )}

                    {isRemoved ? (
                      <button
                        type="button"
                        onClick={() => handleRestoreDish(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-900 text-[11px] font-semibold cursor-pointer"
                      >
                        Restore
                      </button>
                    ) : confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteDish(item.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg bg-[#FBF5DF] border border-[#E5D8B0] text-[#334155] text-[11px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete dish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Body: Clickable Thumbnail + Editable Fields */}
                <div className="flex flex-col sm:flex-row gap-3.5">
                  {/* Thumbnail Preview (single or dual 50/50 + Lightbox) */}
                  <div className="w-full sm:w-28 h-28 rounded-xl overflow-hidden bg-[#1E293B] border border-[#E5D8B0] shrink-0 relative">
                    {img1 && img2 ? (
                      <div className="w-full h-full grid grid-cols-2 relative">
                        <button
                          type="button"
                          onClick={() => setLightbox({ src: img1, title: `${item.name} (1)` })}
                          className="w-full h-full border-r border-[#E5C158]/50 cursor-zoom-in"
                        >
                          <LazyImg src={img1} alt="" shimmerTone="dark" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setLightbox({ src: img2, title: `${item.name} (2)` })}
                          className="w-full h-full cursor-zoom-in"
                        >
                          <LazyImg src={img2} alt="" shimmerTone="dark" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        </button>
                        <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-full bg-[#1E293B]/95 border border-[#E5C158]/60 text-[9px] font-bold text-[#E5C158]">
                          OR
                        </span>
                      </div>
                    ) : img1 || img2 ? (
                      <button
                        type="button"
                        onClick={() => setLightbox({ src: img1 || img2, title: item.name })}
                        className="w-full h-full block cursor-zoom-in"
                      >
                        <LazyImg
                          src={img1 || img2}
                          alt={item.name}
                          shimmerTone="dark"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-semibold uppercase tracking-widest text-[#E5C158]/80 bg-[#1E293B]">
                        No Photo
                      </div>
                    )}
                  </div>

                  {/* Editable Inputs */}
                  <div className="flex-1 min-w-0 space-y-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => queueUpdates({ [`${item.id}__name`]: e.target.value })}
                      placeholder="Dish Name"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] focus:border-[#D4AF37] text-sm font-semibold text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={item.price ?? ''}
                        onChange={(e) =>
                          queueUpdates({ [`${item.id}__price`]: e.target.value })
                        }
                        placeholder="Price (₦)"
                        className="w-full px-3 py-1.5 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] focus:border-[#D4AF37] font-mono text-xs font-bold text-[#8E7322] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30"
                      />
                      <input
                        type="text"
                        value={item.priceRange || ''}
                        onChange={(e) =>
                          queueUpdates({ [`${item.id}__priceRange`]: e.target.value })
                        }
                        placeholder="Range text (optional)"
                        className="w-full px-3 py-1.5 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] focus:border-[#D4AF37] font-mono text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30"
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={(e) =>
                        queueUpdates({ [`${item.id}__description`]: e.target.value })
                      }
                      placeholder="Description..."
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] focus:border-[#D4AF37] text-xs text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/30 resize-none"
                    />
                  </div>
                </div>

                {/* Bottom Image Strip (Image 1 + Collapsible Image 2) */}
                <div className="pt-2.5 border-t border-[#E5D8B0]/70 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={img1}
                      onChange={(e) => queueUpdates({ [item.id]: e.target.value })}
                      placeholder="https://... image URL"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#FDF8E7] border border-[#E5D8B0] focus:border-[#D4AF37] font-mono text-[11px] text-[#334155] focus:outline-none"
                    />
                    <label className="px-2.5 py-1.5 rounded-lg bg-[#FBF5DF] hover:bg-[#E5D8B0]/50 border border-[#E5D8B0] text-[11px] font-semibold text-[#1E293B] cursor-pointer shrink-0">
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          void handleUploadImage(item.id, item.id, e.target.files?.[0])
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handlePasteUrl(item.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FBF5DF] hover:bg-[#E5D8B0]/50 border border-[#E5D8B0] text-[11px] font-semibold text-[#1E293B] cursor-pointer shrink-0"
                    >
                      Paste
                    </button>
                    {img1 && (
                      <button
                        type="button"
                        onClick={() => queueUpdates({ [item.id]: '' })}
                        aria-label="Clear image"
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-700 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {showImg2Field ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={img2}
                        onChange={(e) => queueUpdates({ [`${item.id}_2`]: e.target.value })}
                        placeholder="Second image URL (OR split preview)"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#FDF8E7] border border-[#D4AF37]/60 focus:border-[#D4AF37] font-mono text-[11px] text-[#334155] focus:outline-none"
                      />
                      <label className="px-2.5 py-1.5 rounded-lg bg-[#FBF5DF] hover:bg-[#E5D8B0]/50 border border-[#E5D8B0] text-[11px] font-semibold text-[#1E293B] cursor-pointer shrink-0">
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            void handleUploadImage(item.id, `${item.id}_2`, e.target.files?.[0])
                          }
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void handlePasteUrl(`${item.id}_2`)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FBF5DF] hover:bg-[#E5D8B0]/50 border border-[#E5D8B0] text-[11px] font-semibold text-[#1E293B] cursor-pointer shrink-0"
                      >
                        Paste
                      </button>
                      {img2 && (
                        <button
                          type="button"
                          onClick={() => queueUpdates({ [`${item.id}_2`]: '' })}
                          aria-label="Clear second image"
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-700 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedImg2Ids((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="text-[11px] font-semibold text-[#8E7322] hover:text-[#1E293B] cursor-pointer"
                    >
                      + Add second image (OR split)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Add Dish */}
      {addDishOpen && (
        <div className="fixed inset-0 z-50 bg-[#1E293B]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E5D8B0] shadow-2xl overflow-hidden">
            <div className="bg-[#1E293B] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#D4AF37]">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Add New Dish / Drink
              </h2>
              <button
                type="button"
                onClick={() => setAddDishOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddDish} className="p-5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="uppercase tracking-wider text-[#475569] font-semibold block">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Grilled Croaker Fish with Bole"
                  className="w-full px-3 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="uppercase tracking-wider text-[#475569] font-semibold block">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  >
                    {resolved.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.group})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="uppercase tracking-wider text-[#475569] font-semibold block">
                    Time Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={newTimeNote}
                    onChange={(e) => setNewTimeNote(e.target.value)}
                    placeholder="e.g. 7:00 AM – 11:00 AM"
                    className="w-full px-3 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="uppercase tracking-wider text-[#475569] font-semibold block">
                    Price (₦)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="e.g. 8500"
                    className="w-full px-3 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] font-mono text-sm font-bold text-[#8E7322] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                </div>
                <div className="space-y-1">
                  <label className="uppercase tracking-wider text-[#475569] font-semibold block">
                    Range Text (Optional)
                  </label>
                  <input
                    type="text"
                    value={newPriceRange}
                    onChange={(e) => setNewPriceRange(e.target.value)}
                    placeholder="e.g. ₦8,000 – ₦12,000"
                    className="w-full px-3 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] font-mono text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="uppercase tracking-wider text-[#475569] font-semibold block">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Ingredients, sides, or serving notes..."
                  className="w-full px-3 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
              </div>

              <div className="space-y-1">
                <label className="uppercase tracking-wider text-[#475569] font-semibold block">
                  Image URL (Prefer short https:// URLs)
                </label>
                <input
                  type="text"
                  value={newImage}
                  onChange={(e) => setNewImage(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] font-mono text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
              </div>

              <div className="pt-3 border-t border-[#E5D8B0] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddDishOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5D8B0] bg-white text-[#1E293B] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold uppercase tracking-wider cursor-pointer"
                >
                  Queue Dish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Manage Categories */}
      {manageCatsOpen && (
        <div className="fixed inset-0 z-50 bg-[#1E293B]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white border border-[#E5D8B0] shadow-2xl overflow-hidden">
            <div className="bg-[#1E293B] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#D4AF37]">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Manage Categories
                </h2>
                <p className="text-[11px] text-[#CBD5E1]">
                  Drag rows or use arrows to reorder. Click Dishes / Drinks badge to move groups.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageCatsOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
              {/* Add Category Form */}
              <form
                onSubmit={handleAddCategory}
                className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-4 space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold block">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g. Seafood Platters"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5D8B0] text-[#1E293B] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold block">
                    Group
                  </label>
                  <select
                    value={catGroup}
                    onChange={(e) => setCatGroup(e.target.value as MenuGroup)}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#E5D8B0] text-[#1E293B]"
                  >
                    <option value="dishes">Dishes</option>
                    <option value="drinks">Drinks</option>
                  </select>
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold block">
                    Hours Note
                  </label>
                  <input
                    type="text"
                    value={catHours}
                    onChange={(e) => setCatHours(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5D8B0] text-[#1E293B]"
                  />
                </div>
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 px-3 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold cursor-pointer"
                >
                  Add
                </button>
              </form>

              {/* Active Categories List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                    Active Categories ({resolved.categories.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      queueUpdates({
                        __category_order: JSON.stringify(DEFAULT_CATEGORY_ORDER),
                      })
                    }
                    className="text-[11px] font-semibold text-[#8E7322] hover:text-[#1E293B] cursor-pointer"
                  >
                    Reset Order
                  </button>
                </div>

                <div className="space-y-1.5">
                  {resolved.categories.map((cat, idx) => {
                    const count = categoryItemCounts[cat.id] || 0;
                    const isDefault = DEFAULT_MENU_CATEGORIES.some((d) => d.id === cat.id);

                    return (
                      <div
                        key={cat.id}
                        draggable
                        onDragStart={(e) => {
                          if ((e.target as HTMLElement).closest('button')) {
                            e.preventDefault();
                            return;
                          }
                          e.dataTransfer.setData('text/plain', cat.id);
                          e.dataTransfer.effectAllowed = 'move';
                          setDraggedCatId(cat.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const fromId =
                            e.dataTransfer.getData('text/plain') || draggedCatId;
                          if (fromId) reorderCategory(fromId, cat.id);
                          setDraggedCatId(null);
                        }}
                        onDragEnd={() => setDraggedCatId(null)}
                        className={`p-2.5 rounded-xl bg-[#FDF8E7] border flex items-center justify-between gap-2 transition-colors ${
                          draggedCatId === cat.id
                            ? 'border-[#D4AF37] opacity-70'
                            : 'border-[#E5D8B0]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="flex flex-col shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => stepCategory(cat.id, -1)}
                              aria-label={`Move ${cat.name} up`}
                              className="p-0.5 text-[#475569] hover:text-[#1E293B] disabled:opacity-25 cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === resolved.categories.length - 1}
                              onClick={() => stepCategory(cat.id, 1)}
                              aria-label={`Move ${cat.name} down`}
                              className="p-0.5 text-[#475569] hover:text-[#1E293B] disabled:opacity-25 cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="min-w-0">
                            <p className="font-bold text-[#1E293B] truncate">
                              {cat.name}{' '}
                              <span className="font-mono text-[10px] text-[#64748B]">
                                ({count})
                              </span>
                            </p>
                            <p className="font-mono text-[10px] text-[#64748B] truncate">
                              {cat.id}
                              {cat.hours ? ` · ${cat.hours}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleCategoryGroup(cat.id, cat.group)}
                            title="Click to switch between Dishes and Drinks"
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border cursor-pointer ${
                              cat.group === 'dishes'
                                ? 'bg-[#1E293B] text-[#E5C158] border-[#1E293B]'
                                : 'bg-sky-100 text-sky-900 border-sky-300'
                            }`}
                          >
                            {cat.group === 'dishes' ? 'Dishes' : 'Drinks'}
                          </button>

                          {!isDefault || count >= 0 ? (
                            confirmDeleteCatId === cat.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    queueUpdates({ [`__del_cat__${cat.id}`]: '1' });
                                    setConfirmDeleteCatId(null);
                                  }}
                                  className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Hide {count} {count === 1 ? 'dish' : 'dishes'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCatId(null)}
                                  className="px-2 py-1 rounded bg-white border border-[#E5D8B0] text-[#475569] text-[10px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCatId(cat.id)}
                                className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-700 cursor-pointer"
                                title="Hide / remove category"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Removed Categories Restore List */}
              {resolved.deletedCategories.length > 0 && (
                <div className="pt-3 border-t border-[#E5D8B0] space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 block">
                    Removed Categories ({resolved.deletedCategories.length})
                  </span>
                  <div className="space-y-1.5">
                    {resolved.deletedCategories.map((cat) => (
                      <div
                        key={cat.id}
                        className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2"
                      >
                        <span className="text-[#1E293B] font-semibold">{cat.name}</span>
                        <button
                          type="button"
                          onClick={() => queueUpdates({ [`__del_cat__${cat.id}`]: '' })}
                          className="px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-semibold cursor-pointer"
                        >
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Import JSON Overrides */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1E293B]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E5D8B0] shadow-2xl overflow-hidden">
            <div className="bg-[#1E293B] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#D4AF37]">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Import JSON Overrides
              </h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-[#475569]">
                Paste a JSON overrides backup object. Imported keys are queued safely so you can review and click Save All.
              </p>
              {importError && (
                <p className="text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                  {importError}
                </p>
              )}
              <textarea
                rows={8}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='{ "ct-1__price": "12000" }'
                className="w-full p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] font-mono text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5D8B0] bg-white text-[#1E293B] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyImportJson}
                  className="px-5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold cursor-pointer"
                >
                  Queue Import
                </button>
              </div>
            </div>
          </div>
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
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#1E293B] border border-[#E5C158]/50 text-[#E5C158] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl max-h-[82vh] flex flex-col items-center gap-3 cursor-default"
          >
            <LazyImg
              bare
              src={lightbox.src}
              alt={lightbox.title}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] max-w-full rounded-2xl border-2 border-[#E5C158]/50 object-contain"
            />
            <p className="text-sm font-semibold text-[#FDF8E7]">{lightbox.title}</p>
          </div>
        </div>
      )}
    </div>
  );
}
