import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SEED_ROOM_TYPES, SEED_ADMIN_USER } from '../../prisma/seed';
import type { DigitalKeyRecord } from './keyProvider';
import { getMongoDb, isMongoConfigured } from './mongodb';

const DATA_FILE_PATH = path.join(process.cwd(), 'data', 'paramount-db.json');
const IS_TEST_ENV = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
const MONGO_BACKEND_COLLECTION = 'hotel_booking_backend';
const MONGO_BOOKINGS_COLLECTION = 'hotel_bookings';
const MONGO_DOC_ID = 'main';

export type DbRoomStatus = 'available' | 'reserved' | 'occupied' | 'cleaning' | 'maintenance';
export type DbBookingStatus =
  | 'pending'
  | 'confirmed'
  | 'pre_checked_in'
  | 'checked_in'
  | 'checked_out'
  | 'cancelled';

export interface DbRoomType {
  id: string;
  name: string;
  description: string;
  basePrice: number;
  capacity: number;
  bedType: string;
  amenities: string[];
  images: string[];
}

export interface DbRoom {
  id: string;
  roomNumber: string;
  roomTypeId: string;
  status: DbRoomStatus;
}

export interface DbRateRule {
  id: string;
  roomTypeId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  priceOverride?: number;
  minStay: number;
  isBlackout: boolean;
}

export interface DbBooking {
  id: string;
  reference: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  specialRequests?: string;
  roomTypeId: string;
  roomId: string | null;
  roomNumber?: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  totalPrice: number;
  depositPaid?: number;
  paymentStatus?: string;
  paymentMethod?: string;
  paymentTag?: string;
  status: DbBookingStatus;
  manageTokenHash: string;
  manageToken?: string;
  rejectionReason?: string;
  appreciationEmailSentAt?: string;
  adminEscalationPushSentAt?: string;
  createdAt: string;
}

export interface DbCheckinDetail {
  id: string;
  bookingId: string;
  arrivalTime: string;
  vehiclePlate?: string;
  idDocumentPath: string;
  termsAcceptedAt: string;
}

export interface DbStaffUser {
  id: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'front_desk' | 'housekeeping';
}

export interface DbAuditLog {
  id: string;
  actor: string;
  action: string;
  entity: string;
  timestamp: string;
}

function createInitialRooms(): DbRoom[] {
  const rooms: DbRoom[] = [];
  // Executive Suite (₦58,500): 101 only
  rooms.push({ id: 'room-101', roomNumber: '101', roomTypeId: 'rt-grand', status: 'available' });
  // Balcony Suite (₦63,000): 201, 202
  for (const n of ['201', '202']) {
    rooms.push({ id: `room-${n}`, roomNumber: n, roomTypeId: 'rt-apartment', status: 'available' });
  }
  // Classic (₦40,500): 102–107, 203–207
  for (const n of ['102', '103', '104', '105', '106', '107', '203', '204', '205', '206', '207']) {
    rooms.push({ id: `room-${n}`, roomNumber: n, roomTypeId: 'rt-standard', status: 'available' });
  }
  // Deluxe (₦49,500): 208, 209, 210
  for (const n of ['208', '209', '210']) {
    rooms.push({ id: `room-${n}`, roomNumber: n, roomTypeId: 'rt-executive', status: 'available' });
  }
  return rooms;
}

function normalizeRoomsToCanonical(rawRooms: DbRoom[]): DbRoom[] {
  const canonical = createInitialRooms();
  const prevById = new Map<string, DbRoom>();
  for (const r of rawRooms) {
    prevById.set(r.id, r);
  }
  const hasLegacyLayout =
    rawRooms.some((r) => r.id.startsWith('room-apt-') || r.id.startsWith('room-30')) ||
    prevById.get('room-101')?.roomTypeId !== 'rt-grand' ||
    prevById.get('room-201')?.roomTypeId !== 'rt-apartment' ||
    prevById.get('room-202')?.roomTypeId !== 'rt-apartment' ||
    !prevById.has('room-208');

  if (!hasLegacyLayout && rawRooms.length === canonical.length) {
    return rawRooms;
  }

  return canonical.map((c) => {
    const prev = prevById.get(c.id);
    return prev && prev.roomTypeId === c.roomTypeId ? { ...c, status: prev.status } : c;
  });
}

class BackendStore {
  roomTypes: DbRoomType[] = [...SEED_ROOM_TYPES];
  rooms: DbRoom[] = createInitialRooms();
  rateRules: DbRateRule[] = [];
  bookings: DbBooking[] = [];
  checkinDetails: DbCheckinDetail[] = [];
  digitalKeys: DigitalKeyRecord[] = [];
  staffUsers: DbStaffUser[] = [SEED_ADMIN_USER];
  auditLogs: DbAuditLog[] = [];
  lastUpdatedAt = 0;
  private bookingLock: Promise<void> = Promise.resolve();
  private mongoHydrated = false;

  constructor() {
    this.loadFromDisk();
  }

  private applySnapshot(parsed: Record<string, unknown>) {
    if (Array.isArray(parsed.roomTypes)) {
      const seedById = new Map(SEED_ROOM_TYPES.map((s) => [s.id, s]));
      this.roomTypes = (parsed.roomTypes as DbRoomType[]).map((rt) => {
        const seed = seedById.get(rt.id);
        return {
          ...rt,
          capacity: seed ? seed.capacity : rt.capacity,
          amenities: seed ? [...seed.amenities] : rt.amenities,
          images: seed ? [...seed.images] : rt.images,
        };
      });
    }
    if (Array.isArray(parsed.rooms)) {
      this.rooms = normalizeRoomsToCanonical(parsed.rooms as DbRoom[]);
    }
    if (Array.isArray(parsed.rateRules)) this.rateRules = parsed.rateRules as DbRateRule[];
    if (Array.isArray(parsed.bookings)) this.bookings = parsed.bookings as DbBooking[];
    if (Array.isArray(parsed.checkinDetails)) this.checkinDetails = parsed.checkinDetails as DbCheckinDetail[];
    if (Array.isArray(parsed.digitalKeys)) this.digitalKeys = parsed.digitalKeys as DigitalKeyRecord[];
    if (Array.isArray(parsed.staffUsers) && parsed.staffUsers.length > 0) {
      this.staffUsers = parsed.staffUsers as DbStaffUser[];
    }
    if (Array.isArray(parsed.auditLogs)) this.auditLogs = parsed.auditLogs as DbAuditLog[];
  }

  private getSnapshot() {
    return {
      roomTypes: this.roomTypes,
      rooms: this.rooms,
      rateRules: this.rateRules,
      bookings: this.bookings,
      checkinDetails: this.checkinDetails,
      digitalKeys: this.digitalKeys,
      staffUsers: this.staffUsers,
      auditLogs: this.auditLogs,
    };
  }

  private loadFromDisk() {
    if (IS_TEST_ENV) return;
    try {
      if (fs.existsSync(DATA_FILE_PATH)) {
        const raw = fs.readFileSync(DATA_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        this.applySnapshot(parsed);
      }
    } catch {
      // Fallback to clean seed state if disk file cannot be read
    }
  }

  async ensureLoaded(force = false): Promise<void> {
    if (IS_TEST_ENV) return;
    if (!isMongoConfigured()) {
      if (force) this.loadFromDisk();
      return;
    }
    if (this.mongoHydrated && !force) return;
    try {
      const mongoDb = await getMongoDb();
      if (!mongoDb) return;
      const doc = await mongoDb
        .collection<{ _id: string; updatedAt?: number; data?: Record<string, unknown> }>(
          MONGO_BACKEND_COLLECTION
        )
        .findOne({ _id: MONGO_DOC_ID });
      if (doc?.data) {
        this.applySnapshot(doc.data);
        if (typeof doc.updatedAt === 'number') {
          this.lastUpdatedAt = doc.updatedAt;
        }
      }
      this.mongoHydrated = true;
    } catch (err) {
      console.error('[booking db] Failed to hydrate from MongoDB:', err);
      if (force) this.loadFromDisk();
    }
  }

  async persistAsync(): Promise<void> {
    if (IS_TEST_ENV) return;
    const now = Date.now();
    this.lastUpdatedAt = now;
    const snapshot = this.getSnapshot();

    if (isMongoConfigured()) {
      try {
        const mongoDb = await getMongoDb();
        if (mongoDb) {
          await mongoDb
            .collection<{ _id: string; updatedAt: number; data: Record<string, unknown> }>(
              MONGO_BACKEND_COLLECTION
            )
            .updateOne(
              { _id: MONGO_DOC_ID },
              { $set: { updatedAt: now, data: snapshot } },
              { upsert: true }
            );

          // Mirror individual bookings into the `bookings` collection for easy Atlas/Compass querying
          if (this.bookings.length > 0) {
            const bookingsCol = mongoDb.collection<DbBooking & { _id: string }>(
              MONGO_BOOKINGS_COLLECTION
            );
            await bookingsCol.bulkWrite(
              this.bookings.map((b) => ({
                updateOne: {
                  filter: { _id: b.id },
                  update: { $set: { ...b, _id: b.id } },
                  upsert: true,
                },
              })),
              { ordered: false }
            );
          }
          return;
        }
      } catch (err) {
        console.error('[booking db] MongoDB persist failed, falling back to disk:', err);
      }
    }

    try {
      const dir = path.dirname(DATA_FILE_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(snapshot, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only environments
    }
  }

  persist() {
    if (IS_TEST_ENV) return;
    void this.persistAsync();
  }

  // Atomic transaction/mutex lock to prevent concurrent double-booking
  async withBookingLock<T>(fn: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.bookingLock;
    this.bookingLock = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      await this.ensureLoaded(true);
      const result = await fn();
      await this.persistAsync();
      return result;
    } finally {
      release();
    }
  }

  logAudit(actor: string, action: string, entity: string) {
    this.auditLogs.unshift({
      id: `aud-${crypto.randomBytes(6).toString('hex')}`,
      actor,
      action,
      entity,
      timestamp: new Date().toISOString(),
    });
    this.persist();
  }

  resetForTest() {
    this.roomTypes = [...SEED_ROOM_TYPES];
    this.rooms = createInitialRooms();
    this.rateRules = [];
    this.bookings = [];
    this.checkinDetails = [];
    this.digitalKeys = [];
    this.staffUsers = [SEED_ADMIN_USER];
    this.auditLogs = [];
    this.lastUpdatedAt = 0;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __paramountBookingDb: BackendStore | undefined;
}

export const db: BackendStore =
  globalThis.__paramountBookingDb ?? (globalThis.__paramountBookingDb = new BackendStore());

export function calculateAvailabilityForType(params: {
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
}) {
  const rt = db.roomTypes.find((t) => t.id === params.roomTypeId);
  if (!rt) return null;

  const start = new Date(params.checkIn);
  const end = new Date(params.checkOut);
  const nights = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

  // Check rate rules (blackout, minStay, priceOverride)
  const matchingRules = db.rateRules.filter(
    (r) =>
      r.roomTypeId === rt.id &&
      r.startDate < params.checkOut &&
      r.endDate > params.checkIn
  );

  if (matchingRules.some((r) => r.isBlackout)) {
    return { availableCount: 0, pricePerNight: rt.basePrice, totalPrice: 0, nights, blockedByRule: true };
  }

  const minStayRequired = matchingRules.reduce((max, r) => Math.max(max, r.minStay), 1);
  if (nights < minStayRequired) {
    return { availableCount: 0, pricePerNight: rt.basePrice, totalPrice: 0, nights, blockedByRule: true };
  }

  const pricePerNight = matchingRules.find((r) => r.priceOverride !== undefined)?.priceOverride ?? rt.basePrice;
  const totalPrice = pricePerNight * nights;

  // Count physical rooms of this type currently available (excludes occupied, reserved, maintenance)
  const totalUnits = db.rooms.filter(
    (r) => r.roomTypeId === rt.id && r.status === 'available'
  ).length;

  // Count overlapping active bookings for this roomType that do NOT already hold a non-available physical room
  const overlappingUnassigned = db.bookings.filter((b) => {
    if (
      b.roomTypeId !== rt.id ||
      b.status === 'cancelled' ||
      b.status === 'checked_out' ||
      !(b.checkIn < params.checkOut && b.checkOut > params.checkIn)
    ) {
      return false;
    }
    if (b.roomId) {
      const assigned = db.rooms.find((r) => r.id === b.roomId);
      if (assigned && assigned.status !== 'available') {
        return false; // Already subtracted via room status
      }
    }
    return true;
  }).length;

  const availableCount = Math.max(0, totalUnits - overlappingUnassigned);
  return { availableCount, pricePerNight, totalPrice, nights, blockedByRule: false };
}
