import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getMongoDb, isMongoConfigured } from '@/server/mongodb';
import { db as bookingDb, type DbRoomStatus } from '@/server/db';

function mapOccupancyToDbStatus(occ?: string): DbRoomStatus | null {
  const s = (occ || '').toUpperCase();
  if (s === 'AVAILABLE') return 'available';
  if (s === 'RESERVED') return 'reserved';
  if (s === 'OCCUPIED') return 'occupied';
  if (s === 'OUT_OF_SERVICE') return 'maintenance';
  return null;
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

export async function GET() {
  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      if (db) {
        const doc = await db
          .collection<HotelStateDoc>(COLLECTION_NAME)
          .findOne({ _id: DOC_ID });
        return NextResponse.json(
          {
            updatedAt: doc?.updatedAt ?? 0,
            data: doc?.data ?? null,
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
  return NextResponse.json(
    { ...current, storage: 'local' },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(request: Request) {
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
