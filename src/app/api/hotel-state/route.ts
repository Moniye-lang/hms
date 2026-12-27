import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getMongoDb, isMongoConfigured } from '@/server/mongodb';
import { db as bookingDb, type DbRoomStatus } from '@/server/db';
import { initialRooms } from '@/store/seedData';
import { getVerifiedPortalActor, requirePortalSession } from '@/server/portalGuard';

function mapOccupancyToDbStatus(occ?: string): DbRoomStatus | null {
  const s = (occ || '').toUpperCase();
  if (s === 'AVAILABLE') return 'available';
  if (s === 'RESERVED') return 'reserved';
  if (s === 'OCCUPIED') return 'occupied';
  if (s === 'OUT_OF_SERVICE') return 'maintenance';
  return null;
}

function mapDbStatusToOccupancy(status?: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'occupied') return 'OCCUPIED';
  if (s === 'reserved') return 'RESERVED';
  if (s === 'maintenance') return 'OUT_OF_SERVICE';
  return 'AVAILABLE';
}

const SYNTHETIC_INV_RE = /^inv-/i;
const SYNTHETIC_RES_RE = /^res-\d{3}$/i;
const SYNTHETIC_STAY_RE = /^stay-\d{3}$/i;

function sanitizeHotelStateData(data: Record<string, unknown> | null): {
  data: Record<string, unknown> | null;
  changed: boolean;
} {
  if (!data) return { data: null, changed: false };
  let next = data;
  let changed = false;

  // 1. Normalize rooms strictly to the 17 canonical Paramount Place rooms
  if (Array.isArray(data.rooms)) {
    const rawRooms = data.rooms as Array<Record<string, unknown>>;
    const byId = new Map<string, Record<string, unknown>>();
    for (const r of rawRooms) {
      byId.set(String(r.id || ''), r);
    }
    const isLegacyRooms =
      rawRooms.length !== initialRooms.length ||
      rawRooms.some((r) => {
        const id = String(r.id || '');
        return id.startsWith('room-apt-') || id.startsWith('room-30');
      }) ||
      byId.get('room-101')?.category !== 'Executive Suite' ||
      byId.get('room-101')?.imageUrl !== initialRooms[0]?.imageUrl ||
      byId.get('room-208')?.imageUrl !== '/Smoothly Made Hotel Room Bed.png' ||
      byId.get('room-201')?.category !== 'Balcony Suite' ||
      byId.get('room-202')?.category !== 'Balcony Suite' ||
      rawRooms.some((r) => Number(r.capacity) !== 2) ||
      !byId.has('room-208');

    if (isLegacyRooms) {
      const normalizedRooms = initialRooms.map((canonical) => {
        const prev = byId.get(canonical.id);
        if (prev && prev.category === canonical.category) {
          return {
            ...canonical,
            occupancyStatus: prev.occupancyStatus || canonical.occupancyStatus,
            housekeepingStatus: prev.housekeepingStatus || canonical.housekeepingStatus,
          };
        }
        return canonical;
      });
      next = { ...next, rooms: normalizedRooms };
      changed = true;
    }
  }

  // 2. Strip all synthetic seed inventory items and movements
  if (Array.isArray(data.inventory)) {
    const cleanedInv = (data.inventory as Array<{ id?: string }>).filter(
      (i) => !SYNTHETIC_INV_RE.test(String(i?.id || ''))
    );
    if (cleanedInv.length !== data.inventory.length) {
      next = { ...next, inventory: cleanedInv };
      changed = true;
    }
  }
  if (Array.isArray(data.inventoryMovements)) {
    const cleanedMov = (data.inventoryMovements as Array<{ inventoryItemId?: string }>).filter(
      (m) => !SYNTHETIC_INV_RE.test(String(m?.inventoryItemId || ''))
    );
    if (cleanedMov.length !== data.inventoryMovements.length) {
      next = { ...next, inventoryMovements: cleanedMov };
      changed = true;
    }
  }

  // 3. Strip legacy synthetic demo reservations & stays (res-001..res-022 / Alexander Vance)
  if (Array.isArray(data.reservations)) {
    const cleanedRes = (
      data.reservations as Array<{ id?: string; reference?: string; guestName?: string }>
    ).filter((r) => {
      const id = String(r?.id || '');
      const ref = String(r?.reference || '');
      const name = String(r?.guestName || '');
      return (
        !SYNTHETIC_RES_RE.test(id) &&
        !ref.startsWith('RES-VANCE') &&
        !name.includes('Alexander Vance')
      );
    });
    if (cleanedRes.length !== data.reservations.length) {
      next = { ...next, reservations: cleanedRes };
      changed = true;
    }
  }

  if (Array.isArray(data.activeStays)) {
    const cleanedStays = (
      data.activeStays as Array<{ id?: string; guestName?: string }>
    ).filter(
      (s) =>
        !SYNTHETIC_STAY_RE.test(String(s?.id || '')) &&
        !String(s?.guestName || '').includes('Alexander Vance')
    );
    if (cleanedStays.length !== data.activeStays.length) {
      next = { ...next, activeStays: cleanedStays };
      changed = true;
    }
  }

  return { data: next, changed };
}

function mergeNewerBookingDbRooms(
  data: Record<string, unknown> | null,
  stateUpdatedAt: number
): { data: Record<string, unknown> | null; updatedAt: number } {
  if (!data || !Array.isArray(data.rooms)) {
    return { data, updatedAt: stateUpdatedAt };
  }
  // Only overlay bookingDb rooms if bookingDb was modified strictly AFTER hotel_state
  if (bookingDb.lastUpdatedAt <= stateUpdatedAt) {
    return { data, updatedAt: stateUpdatedAt };
  }
  const byId = new Map(bookingDb.rooms.map((r) => [r.id, r.status]));
  const byNum = new Map(bookingDb.rooms.map((r) => [r.roomNumber, r.status]));
  const mergedRooms = (data.rooms as Array<Record<string, unknown>>).map((room) => {
    const dbStatus =
      byId.get(String(room.id || '')) ?? byNum.get(String(room.roomNumber || ''));
    if (!dbStatus) return room;
    return {
      ...room,
      occupancyStatus: mapDbStatusToOccupancy(dbStatus),
    };
  });
  return {
    data: { ...data, rooms: mergedRooms },
    updatedAt: Math.max(stateUpdatedAt, bookingDb.lastUpdatedAt),
  };
}

async function mirrorRoomStatusesToBookingDb(roomsPayload: unknown): Promise<void> {
  if (!Array.isArray(roomsPayload)) return;
  await bookingDb.ensureLoaded(true);
  let changed = false;
  for (const item of roomsPayload as Array<{ id?: string; roomNumber?: string; occupancyStatus?: string }>) {
    const nextStatus = mapOccupancyToDbStatus(item.occupancyStatus);
    if (!nextStatus) continue;
    const target = bookingDb.rooms.find(
      (r) => (item.id && r.id === item.id) || (item.roomNumber && r.roomNumber === item.roomNumber)
    );
    if (target && target.status !== nextStatus) {
      target.status = nextStatus;
      changed = true;
    }
  }
  if (changed) {
    await bookingDb.persistAsync();
  }
}

const DATA_DIR = path.join(process.cwd(), 'data');
const STATE_FILE_PATH = path.join(DATA_DIR, 'hotel-operations.json');
const COLLECTION_NAME = 'hotel_state';
const DOC_ID = 'main';

interface PersistedHotelPayload {
  updatedAt: number;
  data: Record<string, unknown> | null;
}

interface HotelStateDoc {
  _id: string;
  updatedAt: number;
  data: Record<string, unknown> | null;
}

// Local fallback when MONGODB_URI is not set yet
let memoryState: PersistedHotelPayload = {
  updatedAt: 0,
  data: null,
};

function readLocalState(): PersistedHotelPayload {
  try {
    if (fs.existsSync(STATE_FILE_PATH)) {
      const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as PersistedHotelPayload;
      if (parsed && typeof parsed.updatedAt === 'number') {
        memoryState = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to in-memory copy
  }
  return memoryState;
}

function writeLocalState(nextState: PersistedHotelPayload): void {
  memoryState = nextState;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STATE_FILE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmpPath, STATE_FILE_PATH);
  } catch {
    // Read-only filesystem fallback: memoryState still holds latest state
  }
}

function filterPublicRoomsOnly(
  data: Record<string, unknown> | null
): Record<string, unknown> {
  // Unauthenticated guests only receive room catalog & occupancy availability (zero PII or internal data)
  const rooms = Array.isArray(data?.rooms) ? data.rooms : initialRooms;
  return { rooms };
}

export async function GET(request: Request) {
  await bookingDb.ensureLoaded(true);
  const staffActor = await getVerifiedPortalActor(request);

  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      if (db) {
        const doc = await db
          .collection<HotelStateDoc>(COLLECTION_NAME)
          .findOne({ _id: DOC_ID });
        const sanitized = sanitizeHotelStateData(doc?.data ?? null);
        let stateUpdatedAt = doc?.updatedAt ?? 0;

        // Permanently persist sanitized cleanup back to MongoDB once
        if (sanitized.changed && sanitized.data) {
          stateUpdatedAt = Date.now();
          await db
            .collection<HotelStateDoc>(COLLECTION_NAME)
            .updateOne(
              { _id: DOC_ID },
              { $set: { updatedAt: stateUpdatedAt, data: sanitized.data } },
              { upsert: true }
            );
        }

        const merged = mergeNewerBookingDbRooms(sanitized.data, stateUpdatedAt);
        return NextResponse.json(
          {
            updatedAt: merged.updatedAt,
            data: staffActor ? merged.data : filterPublicRoomsOnly(merged.data),
            storage: 'mongodb',
          },
          { headers: { 'Cache-Control': 'no-store, max-age=0' } }
        );
      }
    } catch (err) {
      console.error('[hotel-state GET] MongoDB error, falling back to local:', err);
    }
  }

  const current = readLocalState();
  const sanitized = sanitizeHotelStateData(current.data);
  let stateUpdatedAt = current.updatedAt;
  if (sanitized.changed && sanitized.data) {
    stateUpdatedAt = Date.now();
    writeLocalState({ updatedAt: stateUpdatedAt, data: sanitized.data });
  }
  const merged = mergeNewerBookingDbRooms(sanitized.data, stateUpdatedAt);
  return NextResponse.json(
    {
      updatedAt: merged.updatedAt,
      data: staffActor ? merged.data : filterPublicRoomsOnly(merged.data),
      storage: 'local',
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(request: Request) {
  const guard = await requirePortalSession(request, [
    'admin',
    'room_staff',
    'stock_staff',
  ]);
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as { data?: Record<string, unknown> };
    if (!body || !body.data || typeof body.data !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const updatedAt = Date.now();

    if (isMongoConfigured()) {
      try {
        const db = await getMongoDb();
        if (db) {
          const collection = db.collection<HotelStateDoc>(COLLECTION_NAME);
          const existing = await collection.findOne({ _id: DOC_ID });
          const mergedData: Record<string, unknown> = {
            ...(existing?.data || {}),
            ...body.data,
          };

          await collection.updateOne(
            { _id: DOC_ID },
            { $set: { updatedAt, data: mergedData } },
            { upsert: true }
          );

          await mirrorRoomStatusesToBookingDb(body.data.rooms);

          return NextResponse.json({
            ok: true,
            updatedAt,
            storage: 'mongodb',
          });
        }
      } catch (err) {
        console.error('[hotel-state POST] MongoDB error, falling back to local:', err);
      }
    }

    const current = readLocalState();
    const mergedData: Record<string, unknown> = {
      ...(current.data || {}),
      ...body.data,
    };

    writeLocalState({ updatedAt, data: mergedData });
    await mirrorRoomStatusesToBookingDb(body.data.rooms);

    return NextResponse.json({
      ok: true,
      updatedAt,
      storage: 'local',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to save hotel state' }, { status: 500 });
  }
}
