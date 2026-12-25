import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getMongoDb, isMongoConfigured } from '@/server/mongodb';
import type { PortalType } from '@/server/portalAuth';

const COLLECTION_NAME = 'staff_activity_logs';
const LOCAL_FILE_PATH = path.join(process.cwd(), 'data', 'staff-activity-logs.json');
const MAX_LOCAL_LOGS = 2000;

export type StaffLogCategory =
  | 'auth'
  | 'booking'
  | 'room'
  | 'stock'
  | 'report'
  | 'account'
  | 'maintenance';

export interface StaffActivityLog {
  id: string;
  timestamp: string;
  actorUsername: string;
  actorName: string;
  portal: PortalType;
  category: StaffLogCategory;
  action: string;
  details: string;
  targetRef?: string;
}

export interface ListStaffLogsFilter {
  portal?: PortalType;
  category?: StaffLogCategory;
  search?: string;
  limit?: number;
}

function readLocalLogs(): StaffActivityLog[] {
  try {
    if (fs.existsSync(LOCAL_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE_PATH, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function writeLocalLogs(logs: StaffActivityLog[]): void {
  try {
    const dir = path.dirname(LOCAL_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      LOCAL_FILE_PATH,
      JSON.stringify(logs.slice(0, MAX_LOCAL_LOGS), null, 2),
      'utf8'
    );
  } catch {
    // ignore read-only FS
  }
}

export async function appendStaffLog(
  input: Omit<StaffActivityLog, 'id' | 'timestamp'>
): Promise<StaffActivityLog> {
  const entry: StaffActivityLog = {
    id: `log-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actorUsername: input.actorUsername.trim() || 'system',
    actorName: input.actorName.trim() || input.actorUsername.trim() || 'Staff',
    portal: input.portal,
    category: input.category,
    action: input.action.trim(),
    details: input.details.trim(),
    targetRef: input.targetRef?.trim() || undefined,
  };

  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        await mongoDb
          .collection<StaffActivityLog & { _id: string }>(COLLECTION_NAME)
          .insertOne({ ...entry, _id: entry.id });
        return entry;
      }
    } catch (err) {
      console.error('[staffLogs] MongoDB insert failed, using local fallback:', err);
    }
  }

  const local = readLocalLogs();
  writeLocalLogs([entry, ...local]);
  return entry;
}

export async function listStaffLogs(
  filters: ListStaffLogsFilter = {}
): Promise<StaffActivityLog[]> {
  const limit = Math.min(Math.max(filters.limit || 200, 1), 500);
  const search = filters.search?.trim().toLowerCase() || '';

  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        const query: Record<string, unknown> = {};
        if (filters.portal) query.portal = filters.portal;
        if (filters.category) query.category = filters.category;

        const docs = await mongoDb
          .collection<StaffActivityLog & { _id: string }>(COLLECTION_NAME)
          .find(query)
          .sort({ timestamp: -1 })
          .limit(search ? 500 : limit)
          .toArray();

        let results = docs.map(({ _id: _unused, ...rest }) => rest);
        if (search) {
          results = results
            .filter(
              (item) =>
                item.actorName.toLowerCase().includes(search) ||
                item.actorUsername.toLowerCase().includes(search) ||
                item.action.toLowerCase().includes(search) ||
                item.details.toLowerCase().includes(search) ||
                (item.targetRef && item.targetRef.toLowerCase().includes(search))
            )
            .slice(0, limit);
        }
        return results;
      }
    } catch (err) {
      console.error('[staffLogs] MongoDB read failed, using local fallback:', err);
    }
  }

  let local = readLocalLogs();
  if (filters.portal) {
    local = local.filter((l) => l.portal === filters.portal);
  }
  if (filters.category) {
    local = local.filter((l) => l.category === filters.category);
  }
  if (search) {
    local = local.filter(
      (item) =>
        item.actorName.toLowerCase().includes(search) ||
        item.actorUsername.toLowerCase().includes(search) ||
        item.action.toLowerCase().includes(search) ||
        item.details.toLowerCase().includes(search) ||
        (item.targetRef && item.targetRef.toLowerCase().includes(search))
    );
  }
  return local.slice(0, limit);
}
