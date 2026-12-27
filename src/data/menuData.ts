export type MenuGroup = 'dishes' | 'drinks';

export interface MenuCategoryDef {
  id: string;
  name: string;
  group: MenuGroup;
  hours?: string;
  isCustom?: boolean;
}

export interface MenuDishItem {
  id: string;
  category: string;
  name: string;
  description: string;
  price: number | null;
  priceRange?: string;
  image: string;
  image2?: string;
  timeNote?: string;
  isCustom?: boolean;
}

/**
 * Canonical category ordering matching Paramount Place's live MongoDB `__category_order`:
 * Food ("dishes") categories together first, then Drink ("drinks") categories.
 */
export const DEFAULT_MENU_CATEGORIES: MenuCategoryDef[] = [
  // Food / Dishes
  { id: 'special', name: 'Paramount Special', group: 'dishes' },
  { id: 'breakfast', name: 'Breakfast', group: 'dishes', hours: '7:00 AM – 11:00 AM' },
  { id: 'starters', name: 'Starters & Small Chops', group: 'dishes' },
  { id: 'continental', name: 'Continental', group: 'dishes' },
  { id: 'nigerian', name: 'Nigerian Dishes', group: 'dishes' },
  { id: 'swallow', name: 'Swallow', group: 'dishes' },
  { id: 'soup', name: 'Soup', group: 'dishes' },
  { id: 'soups', name: 'Soups & Pepper Soup', group: 'dishes' },
  { id: 'grill', name: 'Grill & BBQ', group: 'dishes' },
  { id: 'sides', name: 'Sides & Extras', group: 'dishes' },

  // Drinks
  { id: 'beers', name: 'Beers', group: 'drinks' },
  { id: 'beverages', name: 'Soft Drinks & Beverages', group: 'drinks' },
  { id: 'smoothies', name: 'Smoothies', group: 'drinks' },
  { id: 'milkshakes', name: 'Milkshakes', group: 'drinks' },
  { id: 'energy-drinks', name: 'Energy Drinks', group: 'drinks' },
  { id: 'wines-sparkling', name: 'Wines & Sparkling', group: 'drinks' },
  { id: 'cocktails', name: 'Cocktails', group: 'drinks' },
  { id: 'mocktails', name: 'Mocktails', group: 'drinks' },
  { id: 'shots', name: 'Shots', group: 'drinks' },
  { id: 'whiskey', name: 'Whiskey', group: 'drinks' },
  { id: 'cognac-brandy', name: 'Cognac & Brandy', group: 'drinks' },
  { id: 'vodka', name: 'Vodka', group: 'drinks' },
  { id: 'rum', name: 'Rum', group: 'drinks' },
  { id: 'gin', name: 'Gin', group: 'drinks' },
  { id: 'tequila', name: 'Tequila', group: 'drinks' },
  { id: 'liqueurs', name: 'Liqueurs', group: 'drinks' },
  { id: 'liquers', name: 'Liquers', group: 'drinks' },
  { id: 'mixers', name: 'Mixers', group: 'drinks' },
  { id: 'garnish', name: 'Garnish', group: 'drinks' },
  { id: 'syrups', name: 'Syrups', group: 'drinks' },
  { id: 'other-drinks', name: 'Other Drinks', group: 'drinks' },
];

export const DEFAULT_CATEGORY_ORDER: string[] = DEFAULT_MENU_CATEGORIES.map((c) => c.id);

export const DRINK_CATEGORY_IDS = new Set<string>(
  DEFAULT_MENU_CATEGORIES.filter((c) => c.group === 'drinks').map((c) => c.id)
);

/**
 * Maps known ID prefixes from `paramount.menu_overrides` to their canonical category IDs.
 */
export const ID_PREFIX_TO_CATEGORY: Record<string, string> = {
  ps: 'special',
  bf: 'breakfast',
  brea: 'breakfast',
  st: 'starters',
  ct: 'continental',
  cont: 'continental',
  ng: 'nigerian',
  nige: 'nigerian',
  sw: 'swallow',
  sp: 'soups',
  soup: 'soup',
  gr: 'grill',
  gril: 'grill',
  sd: 'sides',
  side: 'sides',
  br: 'beers',
  beer: 'beers',
  bv: 'beverages',
  beve: 'beverages',
  sm: 'smoothies',
  ms: 'milkshakes',
  ener: 'energy-drinks',
  wine: 'wines-sparkling',
  cock: 'cocktails',
  mock: 'mocktails',
  shot: 'shots',
  whis: 'whiskey',
  cogn: 'cognac-brandy',
  vodk: 'vodka',
  rum: 'rum',
  gin: 'gin',
  tequ: 'tequila',
  lq: 'liqueurs',
  liqu: 'liquers',
  mx: 'mixers',
  gn: 'garnish',
  sy: 'syrups',
  othe: 'other-drinks',
};

/**
 * Static baseline catalog.
 * Atomic edits, prices, names, custom items (`__item__*`), and images in MongoDB
 * `paramount.menu_overrides` automatically overlay and extend this baseline.
 */
export const BASE_MENU_ITEMS: MenuDishItem[] = [];
