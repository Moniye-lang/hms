import {
  BASE_MENU_ITEMS,
  DEFAULT_MENU_CATEGORIES,
  DEFAULT_CATEGORY_ORDER,
  DRINK_CATEGORY_IDS,
  ID_PREFIX_TO_CATEGORY,
  type MenuCategoryDef,
  type MenuDishItem,
  type MenuGroup,
} from '@/data/menuData';

export type MenuOverridesMap = Record<string, string>;

export interface RawDbCategory {
  id: string;
  name: string;
  group?: string;
  note?: string;
  order?: number;
  deleted?: boolean;
}

export interface RawDbDish {
  id: string;
  category: string;
  name: string;
  price?: number | null;
  priceRange?: string;
  description?: string;
  time?: string;
  image?: string;
  image2?: string;
  order?: number;
  deleted?: boolean;
}

export interface ResolvedMenuState {
  categories: MenuCategoryDef[];
  deletedCategories: MenuCategoryDef[];
  items: MenuDishItem[];
  deletedItems: MenuDishItem[];
  categoryMap: Record<string, MenuCategoryDef>;
  customItemIds: Set<string>;
  modifiedItemIds: Set<string>;
  deletedItemIds: Set<string>;
  deletedCategoryIds: Set<string>;
}

const UNCATEGORIZED_DEF: MenuCategoryDef = {
  id: 'uncategorized',
  name: 'Uncategorized',
  group: 'dishes',
};

export function inferGroupForCategory(
  id: string,
  explicitGroup?: string
): MenuGroup {
  if (explicitGroup === 'dishes' || explicitGroup === 'drinks') {
    return explicitGroup;
  }
  const low = id.toLowerCase();
  if (
    DRINK_CATEGORY_IDS.has(low) ||
    low.includes('drink') ||
    low.includes('beer') ||
    low.includes('wine') ||
    low.includes('cocktail') ||
    low.includes('mocktail') ||
    low.includes('shot') ||
    low.includes('whis') ||
    low.includes('vodka') ||
    low.includes('gin') ||
    low.includes('rum') ||
    low.includes('tequila') ||
    low.includes('cognac') ||
    low.includes('liquer') ||
    low.includes('liqueur') ||
    low.includes('smoothie') ||
    low.includes('milkshake') ||
    low.includes('beverage')
  ) {
    return 'drinks';
  }
  return 'dishes';
}

export function resolveMenuImageUrl(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
    return clean;
  }
  if (clean.startsWith('/uploads/')) {
    const uploadsBase = (process.env.NEXT_PUBLIC_MENU_UPLOADS_BASE_URL || '')
      .trim()
      .replace(/\/+$/, '');
    return uploadsBase ? `${uploadsBase}${clean}` : clean;
  }
  return clean;
}

function parsePrice(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(String(raw).replace(/[₦,\s]/g, ''));
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function safeJsonParse<T>(raw?: string): T | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function inferCategoryFromId(id: string): string {
  const prefix = id.split('-')[0]?.toLowerCase() || '';
  return ID_PREFIX_TO_CATEGORY[prefix] || 'uncategorized';
}

export function formatMenuPrice(item: { price: number | null; priceRange?: string }): string {
  if (item.priceRange && item.priceRange.trim()) {
    const trimmed = item.priceRange.trim();
    return trimmed.startsWith('₦') ? trimmed : `₦${trimmed}`;
  }
  if (typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0) {
    return `₦${item.price.toLocaleString('en-NG')}`;
  }
  return '—';
}

/**
 * Unified menu resolver:
 * - Primary mode: Uses structured `paramount.categories` (31 categories) and
 *   `paramount.dishes` (297 dishes) directly, then overlays any pending atomic
 *   dirty keys on top.
 * - Fallback mode: Resolves from static baseline + `menu_overrides` key/value docs.
 */
export function resolveMenuFromData(input: {
  categories?: RawDbCategory[];
  dishes?: RawDbDish[];
  overrides?: MenuOverridesMap;
}): ResolvedMenuState {
  const overrides = input.overrides || {};
  const dbCategories = Array.isArray(input.categories) ? input.categories : [];
  const dbDishes = Array.isArray(input.dishes) ? input.dishes : [];
  const hasStructuredCollections = dbCategories.length > 0 || dbDishes.length > 0;

  // 1. Deleted item flags
  const deletedItemIds = new Set<string>();
  for (const d of dbDishes) {
    if (d.deleted && d.id) deletedItemIds.add(d.id);
  }
  const legacyDeleted = safeJsonParse<string[]>(overrides.__deleted_items);
  if (Array.isArray(legacyDeleted)) {
    for (const id of legacyDeleted) {
      if (typeof id === 'string' && id.trim()) deletedItemIds.add(id.trim());
    }
  }
  for (const [key, val] of Object.entries(overrides)) {
    if (key.startsWith('__del_item__')) {
      const id = key.slice('__del_item__'.length);
      if (val === '1' || val === 'true') deletedItemIds.add(id);
      else if (val === '' || val === '0' || val === 'false') deletedItemIds.delete(id);
    }
  }

  // 2. Deleted category flags
  const deletedCategoryIds = new Set<string>();
  for (const c of dbCategories) {
    if (c.deleted && c.id) deletedCategoryIds.add(c.id);
  }
  for (const [key, val] of Object.entries(overrides)) {
    if (key.startsWith('__del_cat__')) {
      const id = key.slice('__del_cat__'.length);
      if (val === '1' || val === 'true') deletedCategoryIds.add(id);
      else if (val === '' || val === '0' || val === 'false') deletedCategoryIds.delete(id);
    }
  }

  // 3. Build categories map
  const catById = new Map<string, MenuCategoryDef & { order?: number }>();
  if (hasStructuredCollections && dbCategories.length > 0) {
    for (const c of dbCategories) {
      if (!c.id || !c.name) continue;
      catById.set(c.id, {
        id: c.id,
        name: c.name.trim(),
        group: inferGroupForCategory(c.id, c.group),
        hours: c.note?.trim() || undefined,
        order: typeof c.order === 'number' ? c.order : 999,
        isCustom: !DEFAULT_MENU_CATEGORIES.some((d) => d.id === c.id),
      });
    }
  } else {
    DEFAULT_MENU_CATEGORIES.forEach((def, idx) => {
      catById.set(def.id, { ...def, order: idx });
    });
  }

  // Overlay custom category overrides (__custom_categories, __cat__<id>, __cat_group__<id>)
  const legacyCustomCats = safeJsonParse<
    Array<{ id?: string; name?: string; group?: string; hours?: string; note?: string }>
  >(overrides.__custom_categories);
  if (Array.isArray(legacyCustomCats)) {
    for (const c of legacyCustomCats) {
      if (!c?.id || !c?.name) continue;
      const existing = catById.get(c.id);
      catById.set(c.id, {
        id: c.id,
        name: c.name.trim(),
        group: inferGroupForCategory(c.id, c.group || existing?.group),
        hours: (c.note || c.hours)?.trim() || existing?.hours,
        order: existing?.order ?? 999,
        isCustom: !DEFAULT_MENU_CATEGORIES.some((d) => d.id === c.id),
      });
    }
  }

  for (const [key, val] of Object.entries(overrides)) {
    if (!key.startsWith('__cat__')) continue;
    const parsed = safeJsonParse<{
      id?: string;
      name?: string;
      group?: string;
      hours?: string;
      note?: string;
    }>(val);
    if (!parsed?.id || !parsed?.name) continue;
    const existing = catById.get(parsed.id);
    catById.set(parsed.id, {
      id: parsed.id,
      name: parsed.name.trim(),
      group: inferGroupForCategory(parsed.id, parsed.group || existing?.group),
      hours: (parsed.note || parsed.hours)?.trim() || existing?.hours,
      order: existing?.order ?? 999,
      isCustom: !DEFAULT_MENU_CATEGORIES.some((d) => d.id === parsed.id),
    });
  }

  for (const [key, val] of Object.entries(overrides)) {
    if (!key.startsWith('__cat_group__')) continue;
    const catId = key.slice('__cat_group__'.length);
    const existing = catById.get(catId);
    if (existing && (val === 'dishes' || val === 'drinks')) {
      catById.set(catId, { ...existing, group: val });
    }
  }

  // 4. Build dishes map (preserving exact DB order)
  const itemById = new Map<string, MenuDishItem & { _order?: number }>();
  const customItemIds = new Set<string>();
  const modifiedItemIds = new Set<string>();

  if (hasStructuredCollections) {
    dbDishes.forEach((d, idx) => {
      if (!d.id || !d.name?.trim()) return;
      itemById.set(d.id, {
        id: d.id,
        category: (d.category || inferCategoryFromId(d.id)).trim() || 'uncategorized',
        name: d.name.trim(),
        description: (d.description || '').trim(),
        price: parsePrice(d.price),
        priceRange: d.priceRange?.trim() || undefined,
        image: resolveMenuImageUrl(d.image),
        image2: resolveMenuImageUrl(d.image2) || undefined,
        timeNote: d.time?.trim() || undefined,
        _order: typeof d.order === 'number' ? d.order : idx,
      });
    });
  } else {
    BASE_MENU_ITEMS.forEach((base, idx) => {
      itemById.set(base.id, { ...base, _order: idx });
    });
  }

  const upsertCustomItem = (raw: {
    id?: string;
    category?: string;
    name?: string;
    description?: string;
    price?: number | string | null;
    priceRange?: string;
    image?: string;
    image2?: string;
    timeNote?: string;
    time?: string;
  }) => {
    if (!raw?.id || !raw?.name?.trim()) return;
    const id = raw.id.trim();
    customItemIds.add(id);
    const existing = itemById.get(id);
    itemById.set(id, {
      id,
      category: (raw.category || existing?.category || inferCategoryFromId(id)).trim() || 'uncategorized',
      name: raw.name.trim(),
      description: (raw.description || '').trim(),
      price: parsePrice(raw.price),
      priceRange: raw.priceRange?.trim() || undefined,
      image: resolveMenuImageUrl(raw.image),
      image2: resolveMenuImageUrl(raw.image2) || undefined,
      timeNote: (raw.timeNote || raw.time || '').trim() || undefined,
      isCustom: true,
      _order: existing?._order ?? 9999,
    });
  };

  if (!hasStructuredCollections) {
    const legacyCustomItems = safeJsonParse<Array<Record<string, unknown>>>(
      overrides.__custom_items
    );
    if (Array.isArray(legacyCustomItems)) {
      for (const raw of legacyCustomItems) {
        upsertCustomItem(raw as Parameters<typeof upsertCustomItem>[0]);
      }
    }
  }

  for (const [key, val] of Object.entries(overrides)) {
    if (!key.startsWith('__item__')) continue;
    const parsed = safeJsonParse<Parameters<typeof upsertCustomItem>[0]>(val);
    if (parsed) upsertCustomItem(parsed);
  }

  if (!hasStructuredCollections) {
    for (const [key, val] of Object.entries(overrides)) {
      if (key.startsWith('__') || !key.endsWith('__name')) continue;
      const id = key.slice(0, -'__name'.length);
      if (!id || !val?.trim()) continue;
      if (!itemById.has(id)) {
        itemById.set(id, {
          id,
          category: inferCategoryFromId(id),
          name: val.trim(),
          description: '',
          price: null,
          image: '',
          isCustom: false,
          _order: 9999,
        });
      }
    }
  }

  // 5. Overlay atomic field overrides (used for live Admin dirtyQueue edits & legacy overrides)
  for (const [id, item] of Array.from(itemById.entries())) {
    let modified = false;
    const next: MenuDishItem & { _order?: number } = { ...item };

    if (Object.prototype.hasOwnProperty.call(overrides, id)) {
      next.image = resolveMenuImageUrl(overrides[id]);
      modified = true;
    }
    if (Object.prototype.hasOwnProperty.call(overrides, `${id}_2`)) {
      next.image2 = resolveMenuImageUrl(overrides[`${id}_2`]) || undefined;
      modified = true;
    }
    if (
      Object.prototype.hasOwnProperty.call(overrides, `${id}__name`) &&
      overrides[`${id}__name`]?.trim()
    ) {
      next.name = overrides[`${id}__name`].trim();
      modified = true;
    }
    if (Object.prototype.hasOwnProperty.call(overrides, `${id}__price`)) {
      next.price = parsePrice(overrides[`${id}__price`]);
      modified = true;
    }
    if (Object.prototype.hasOwnProperty.call(overrides, `${id}__priceRange`)) {
      next.priceRange = overrides[`${id}__priceRange`].trim() || undefined;
      modified = true;
    }
    if (Object.prototype.hasOwnProperty.call(overrides, `${id}__description`)) {
      next.description = overrides[`${id}__description`].trim();
      modified = true;
    }
    if (
      Object.prototype.hasOwnProperty.call(overrides, `${id}__category`) &&
      overrides[`${id}__category`]?.trim()
    ) {
      next.category = overrides[`${id}__category`].trim();
      modified = true;
    }
    if (Object.prototype.hasOwnProperty.call(overrides, `${id}__time`)) {
      next.timeNote = overrides[`${id}__time`].trim() || undefined;
      modified = true;
    }

    // Never silently drop orphaned items if their category is missing
    if (!catById.has(next.category) && !deletedCategoryIds.has(next.category)) {
      next.category = 'uncategorized';
      if (!catById.has('uncategorized')) {
        catById.set('uncategorized', { ...UNCATEGORIZED_DEF, order: 9999 });
      }
    }

    if (modified) modifiedItemIds.add(id);
    itemById.set(id, next);
  }

  // 6. Order categories (Food first, then Drinks; explicit __category_order overrides DB order)
  const storedOrder = safeJsonParse<string[]>(overrides.__category_order);
  const explicitOrderRank = new Map<string, number>();
  if (Array.isArray(storedOrder) && storedOrder.length > 0) {
    storedOrder.forEach((id, idx) => explicitOrderRank.set(id, idx));
  } else if (!hasStructuredCollections) {
    DEFAULT_CATEGORY_ORDER.forEach((id, idx) => explicitOrderRank.set(id, idx));
  }

  const allCats = Array.from(catById.values());
  const sortCats = (list: Array<MenuCategoryDef & { order?: number }>): MenuCategoryDef[] =>
    list
      .sort((a, b) => {
        if (a.group !== b.group) return a.group === 'dishes' ? -1 : 1;
        const ra = explicitOrderRank.has(a.id)
          ? explicitOrderRank.get(a.id)!
          : (a.order ?? 9999);
        const rb = explicitOrderRank.has(b.id)
          ? explicitOrderRank.get(b.id)!
          : (b.order ?? 9999);
        if (ra !== rb) return ra - rb;
        return a.name.localeCompare(b.name);
      })
      .map(({ order: _o, ...clean }) => clean);

  const activeCategories = sortCats(allCats.filter((c) => !deletedCategoryIds.has(c.id)));
  const deletedCategories = sortCats(allCats.filter((c) => deletedCategoryIds.has(c.id)));

  const categoryMap: Record<string, MenuCategoryDef> = {};
  for (const c of [...activeCategories, ...deletedCategories]) {
    categoryMap[c.id] = c;
  }

  // 7. Split active vs deleted items (preserving exact DB order)
  const sortedItems = Array.from(itemById.values()).sort(
    (a, b) => (a._order ?? 9999) - (b._order ?? 9999)
  );

  const items: MenuDishItem[] = [];
  const deletedItems: MenuDishItem[] = [];
  for (const { _order: _unused, ...item } of sortedItems) {
    if (deletedItemIds.has(item.id)) {
      deletedItems.push(item);
    } else if (!deletedCategoryIds.has(item.category)) {
      items.push(item);
    }
  }

  return {
    categories: activeCategories,
    deletedCategories,
    items,
    deletedItems,
    categoryMap,
    customItemIds,
    modifiedItemIds,
    deletedItemIds,
    deletedCategoryIds,
  };
}

export function resolveMenuFromOverrides(overrides: MenuOverridesMap): ResolvedMenuState {
  return resolveMenuFromData({ overrides });
}
