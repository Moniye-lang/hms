import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { MongoClient, type Db } from 'mongodb';

const OVERRIDES_COLLECTION = 'menu_overrides';
const CATEGORIES_COLLECTION = 'categories';
const DISHES_COLLECTION = 'dishes';
const DEFAULT_MENU_DB = 'paramount';
const LOCAL_FALLBACK_PATH = path.join(process.cwd(), 'data', 'menu-overrides-fallback.json');

interface MenuOverrideDoc {
  _id: string;
  value: string;
  updatedAt: Date;
}

export interface DbMenuCategoryDoc {
  _id?: string;
  id: string;
  name: string;
  group: 'dishes' | 'drinks';
  note?: string;
  order?: number;
  deleted?: boolean;
}

export interface DbMenuDishDoc {
  _id?: string;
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

declare global {
  // eslint-disable-next-line no-var
  var __paramountMenuPrimaryClient: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var __paramountMenuBackupClient: Promise<MongoClient> | undefined;
}

function getPrimaryUri(): string {
  return (process.env.MENU_MONGODB_URI || process.env.MONGODB_URI || '').trim();
}

function getBackupUri(): string {
  return (process.env.MENU_MONGODB_URI_BACKUP || '').trim();
}

function getMenuDbName(): string {
  return (process.env.MENU_MONGODB_DB || DEFAULT_MENU_DB).trim() || DEFAULT_MENU_DB;
}

async function connectClient(
  uri: string,
  slot: 'primary' | 'backup'
): Promise<MongoClient | null> {
  if (!uri) return null;

  const existing =
    slot === 'primary'
      ? globalThis.__paramountMenuPrimaryClient
      : globalThis.__paramountMenuBackupClient;

  if (!existing) {
    const client = new MongoClient(uri, {
      maxPoolSize: 8,
      serverSelectionTimeoutMS: 5000,
    });
    const promise = client.connect().catch((err) => {
      if (slot === 'primary') globalThis.__paramountMenuPrimaryClient = undefined;
      else globalThis.__paramountMenuBackupClient = undefined;
      throw err;
    });
    if (slot === 'primary') globalThis.__paramountMenuPrimaryClient = promise;
    else globalThis.__paramountMenuBackupClient = promise;
    return promise;
  }

  return existing;
}

async function getMenuDb(slot: 'primary' | 'backup'): Promise<Db | null> {
  const uri = slot === 'primary' ? getPrimaryUri() : getBackupUri();
  if (!uri) return null;
  const client = await connectClient(uri, slot);
  if (!client) return null;
  return client.db(getMenuDbName());
}

function readLocalFallback(): Record<string, string> {
  try {
    if (fs.existsSync(LOCAL_FALLBACK_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FALLBACK_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeLocalFallback(updates: Record<string, string | null>): void {
  try {
    const current = readLocalFallback();
    for (const [k, v] of Object.entries(updates)) {
      if (v === null) delete current[k];
      else current[k] = v;
    }
    const dir = path.dirname(LOCAL_FALLBACK_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_FALLBACK_PATH, JSON.stringify(current, null, 2), 'utf8');
  } catch {
    // ignore read-only FS
  }
}

export async function readMenuData(): Promise<{
  categories: DbMenuCategoryDoc[];
  dishes: DbMenuDishDoc[];
  overrides: Record<string, string>;
  source: 'primary' | 'backup' | 'local';
  etag: string;
}> {
  const tryReadSlot = async (slot: 'primary' | 'backup') => {
    const db = await getMenuDb(slot);
    if (!db) return null;

    const [catDocs, dishDocs] = await Promise.all([
      db
        .collection<DbMenuCategoryDoc>(CATEGORIES_COLLECTION)
        .find({})
        .sort({ order: 1 })
        .toArray(),
      db
        .collection<DbMenuDishDoc>(DISHES_COLLECTION)
        .find({})
        .sort({ order: 1 })
        .toArray(),
    ]);

    if (catDocs.length > 0 || dishDocs.length > 0) {
      const categories: DbMenuCategoryDoc[] = catDocs.map((c) => ({
        id: String(c.id || c._id || ''),
        name: String(c.name || ''),
        group: c.group === 'drinks' ? 'drinks' : 'dishes',
        note: typeof c.note === 'string' ? c.note : '',
        order: typeof c.order === 'number' ? c.order : 999,
        deleted: Boolean(c.deleted),
      }));

      const uploadsBase = (
        process.env.MENU_UPLOADS_BASE_URL ||
        process.env.NEXT_PUBLIC_MENU_UPLOADS_BASE_URL ||
        ''
      )
        .trim()
        .replace(/\/+$/, '');
      const resolveUpload = (val: unknown): string => {
        const s = typeof val === 'string' ? val.trim() : '';
        if (uploadsBase && s.startsWith('/uploads/')) {
          return `${uploadsBase}${s}`;
        }
        return s;
      };

      const dishes: DbMenuDishDoc[] = dishDocs.map((d) => ({
        id: String(d.id || d._id || ''),
        category: String(d.category || 'uncategorized'),
        name: String(d.name || ''),
        price:
          typeof d.price === 'number' && Number.isFinite(d.price)
            ? d.price
            : null,
        priceRange: typeof d.priceRange === 'string' ? d.priceRange : '',
        description: typeof d.description === 'string' ? d.description : '',
        time: typeof d.time === 'string' ? d.time : '',
        image: resolveUpload(d.image),
        image2: resolveUpload(d.image2),
        order: typeof d.order === 'number' ? d.order : 9999,
        deleted: Boolean(d.deleted),
      }));

      return { categories, dishes, overrides: {} as Record<string, string> };
    }

    // Legacy fallback: read from menu_overrides if categories/dishes are empty
    const docs = await db
      .collection<MenuOverrideDoc>(OVERRIDES_COLLECTION)
      .find({}, { projection: { _id: 1, value: 1 } })
      .toArray();
    const map: Record<string, string> = {};
    for (const d of docs) {
      if (typeof d._id === 'string' && typeof d.value === 'string') {
        map[d._id] = d.value;
      }
    }
    return { categories: [], dishes: [], overrides: map };
  };

  let payload: {
    categories: DbMenuCategoryDoc[];
    dishes: DbMenuDishDoc[];
    overrides: Record<string, string>;
  } | null = null;
  let source: 'primary' | 'backup' | 'local' = 'local';

  try {
    payload = await tryReadSlot('primary');
    if (payload) source = 'primary';
  } catch (err) {
    console.error('[menuDb] Primary read failed, trying backup:', err);
  }

  if (!payload && getBackupUri()) {
    try {
      payload = await tryReadSlot('backup');
      if (payload) source = 'backup';
    } catch (err) {
      console.error('[menuDb] Backup read failed, using local fallback:', err);
    }
  }

  if (!payload) {
    payload = {
      categories: [],
      dishes: [],
      overrides: readLocalFallback(),
    };
    source = 'local';
  }

  const hash = crypto
    .createHash('sha1')
    .update(JSON.stringify(payload))
    .digest('hex')
    .slice(0, 16);

  return {
    ...payload,
    source,
    etag: `W/"menu-${hash}"`,
  };
}

function parseOptionalPrice(val: string | null): number | null {
  if (!val) return null;
  const num = Number(val.replace(/[₦,\s]/g, ''));
  return Number.isFinite(num) && num >= 0 ? num : null;
}

async function applyUpdatesToDb(
  db: Db,
  updates: Record<string, string | null>
): Promise<void> {
  const now = new Date();
  const entries = Object.entries(updates);

  const overrideOps: any[] = [];
  const dishOps: any[] = [];
  const catOps: any[] = [];

  for (const [key, value] of entries) {
    // 1. Always mirror atomically into menu_overrides
    overrideOps.push(
      value === null
        ? { deleteOne: { filter: { _id: key } } }
        : {
            updateOne: {
              filter: { _id: key },
              update: { $set: { value, updatedAt: now } },
              upsert: true,
            },
          }
    );

    // 2. Apply structured atomic updates into `categories` and `dishes`
    if (key === '__category_order' && typeof value === 'string') {
      try {
        const order = JSON.parse(value);
        if (Array.isArray(order)) {
          order.forEach((catId, idx) => {
            if (typeof catId === 'string' && catId.trim()) {
              catOps.push({
                updateOne: {
                  filter: { _id: catId.trim() },
                  update: { $set: { order: idx, updatedAt: now } },
                },
              });
            }
          });
        }
      } catch {
        // ignore invalid order JSON
      }
      continue;
    }

    if (key.startsWith('__cat__') && typeof value === 'string') {
      try {
        const parsed = JSON.parse(value) as {
          id?: string;
          name?: string;
          group?: string;
          hours?: string;
          note?: string;
        };
        const id = parsed.id || key.slice('__cat__'.length);
        if (id) {
          catOps.push({
            updateOne: {
              filter: { _id: id },
              update: {
                $set: {
                  id,
                  name: parsed.name || id,
                  group: parsed.group === 'drinks' ? 'drinks' : 'dishes',
                  note: parsed.note ?? parsed.hours ?? '',
                  deleted: false,
                  updatedAt: now,
                },
              },
              upsert: true,
            },
          });
        }
      } catch {
        // ignore invalid category JSON
      }
      continue;
    }

    if (key.startsWith('__cat_group__') && (value === 'dishes' || value === 'drinks')) {
      const catId = key.slice('__cat_group__'.length);
      catOps.push({
        updateOne: {
          filter: { _id: catId },
          update: { $set: { group: value, updatedAt: now } },
        },
      });
      continue;
    }

    if (key.startsWith('__del_cat__')) {
      const catId = key.slice('__del_cat__'.length);
      const isDeleted = value === '1' || value === 'true';
      catOps.push({
        updateOne: {
          filter: { _id: catId },
          update: { $set: { deleted: isDeleted, updatedAt: now } },
        },
      });
      continue;
    }

    if (key.startsWith('__item__') && typeof value === 'string') {
      try {
        const parsed = JSON.parse(value) as {
          id?: string;
          category?: string;
          name?: string;
          price?: number | string | null;
          priceRange?: string;
          description?: string;
          time?: string;
          timeNote?: string;
          image?: string;
          image2?: string;
        };
        const id = parsed.id || key.slice('__item__'.length);
        if (id) {
          const priceNum =
            typeof parsed.price === 'number'
              ? parsed.price
              : parseOptionalPrice(parsed.price != null ? String(parsed.price) : null);
          dishOps.push({
            updateOne: {
              filter: { _id: id },
              update: {
                $set: {
                  id,
                  category: parsed.category || 'uncategorized',
                  name: parsed.name || id,
                  price: priceNum,
                  priceRange: parsed.priceRange || '',
                  description: parsed.description || '',
                  time: parsed.time ?? parsed.timeNote ?? '',
                  image: parsed.image || '',
                  image2: parsed.image2 || '',
                  deleted: false,
                  updatedAt: now,
                },
                $setOnInsert: { order: 999 },
              },
              upsert: true,
            },
          });
        }
      } catch {
        // ignore
      }
      continue;
    }

    if (key.startsWith('__del_item__')) {
      const id = key.slice('__del_item__'.length);
      const isDeleted = value === '1' || value === 'true';
      dishOps.push({
        updateOne: {
          filter: { _id: id },
          update: { $set: { deleted: isDeleted, updatedAt: now } },
        },
      });
      continue;
    }

    if (key.startsWith('__')) continue;

    // Field-level dish updates
    if (key.endsWith('__name')) {
      const id = key.slice(0, -'__name'.length);
      if (value !== null) {
        dishOps.push({
          updateOne: { filter: { _id: id }, update: { $set: { name: value, updatedAt: now } } },
        });
      }
    } else if (key.endsWith('__price')) {
      const id = key.slice(0, -'__price'.length);
      dishOps.push({
        updateOne: {
          filter: { _id: id },
          update: { $set: { price: parseOptionalPrice(value), updatedAt: now } },
        },
      });
    } else if (key.endsWith('__priceRange')) {
      const id = key.slice(0, -'__priceRange'.length);
      dishOps.push({
        updateOne: {
          filter: { _id: id },
          update: { $set: { priceRange: value ?? '', updatedAt: now } },
        },
      });
    } else if (key.endsWith('__description')) {
      const id = key.slice(0, -'__description'.length);
      dishOps.push({
        updateOne: {
          filter: { _id: id },
          update: { $set: { description: value ?? '', updatedAt: now } },
        },
      });
    } else if (key.endsWith('__category')) {
      const id = key.slice(0, -'__category'.length);
      if (value) {
        dishOps.push({
          updateOne: {
            filter: { _id: id },
            update: { $set: { category: value, updatedAt: now } },
          },
        });
      }
    } else if (key.endsWith('__time')) {
      const id = key.slice(0, -'__time'.length);
      dishOps.push({
        updateOne: {
          filter: { _id: id },
          update: { $set: { time: value ?? '', updatedAt: now } },
        },
      });
    } else if (key.endsWith('_2')) {
      const id = key.slice(0, -2);
      dishOps.push({
        updateOne: {
          filter: { _id: id },
          update: { $set: { image2: value ?? '', updatedAt: now } },
        },
      });
    } else {
      dishOps.push({
        updateOne: {
          filter: { _id: key },
          update: { $set: { image: value ?? '', updatedAt: now } },
        },
      });
    }
  }

  const tasks: Promise<unknown>[] = [];
  if (overrideOps.length > 0) {
    tasks.push(db.collection(OVERRIDES_COLLECTION).bulkWrite(overrideOps, { ordered: false }));
  }
  if (dishOps.length > 0) {
    tasks.push(db.collection(DISHES_COLLECTION).bulkWrite(dishOps, { ordered: false }));
  }
  if (catOps.length > 0) {
    tasks.push(db.collection(CATEGORIES_COLLECTION).bulkWrite(catOps, { ordered: false }));
  }
  await Promise.all(tasks);
}

/**
 * Atomic per-key write with simultaneous Dual-MongoDB mirroring across
 * `dishes`, `categories`, and `menu_overrides`.
 */
export async function writeMenuOverridesAtomic(
  updates: Record<string, string | null>
): Promise<{
  ok: boolean;
  savedKeys: string[];
  primaryOk: boolean;
  backupOk: boolean | null;
  warning?: string;
}> {
  const savedKeys = Object.keys(updates);
  if (savedKeys.length === 0) {
    return { ok: true, savedKeys: [], primaryOk: true, backupOk: null };
  }

  const runSlot = async (slot: 'primary' | 'backup'): Promise<boolean> => {
    const db = await getMenuDb(slot);
    if (!db) return false;
    await applyUpdatesToDb(db, updates);
    return true;
  };

  const hasPrimary = Boolean(getPrimaryUri());
  const hasBackup = Boolean(getBackupUri());

  if (!hasPrimary && !hasBackup) {
    writeLocalFallback(updates);
    return {
      ok: true,
      savedKeys,
      primaryOk: false,
      backupOk: null,
      warning: 'Saved locally only (MENU_MONGODB_URI not configured).',
    };
  }

  const [primaryRes, backupRes] = await Promise.allSettled([
    hasPrimary ? runSlot('primary') : Promise.resolve(false),
    hasBackup ? runSlot('backup') : Promise.resolve(false),
  ]);

  const primaryOk = primaryRes.status === 'fulfilled' && primaryRes.value === true;
  const backupOk = hasBackup
    ? backupRes.status === 'fulfilled' && backupRes.value === true
    : null;

  if (!primaryOk && !backupOk) {
    return {
      ok: false,
      savedKeys: [],
      primaryOk: false,
      backupOk,
      warning: 'Could not write to MongoDB primary or backup database.',
    };
  }

  let warning: string | undefined;
  if (hasPrimary && !primaryOk) {
    warning = 'Primary MongoDB write failed; saved to backup mirror.';
  } else if (hasBackup && !backupOk) {
    warning = 'Saved to primary MongoDB, but backup mirror write failed.';
  }

  return {
    ok: true,
    savedKeys,
    primaryOk,
    backupOk,
    warning,
  };
}
