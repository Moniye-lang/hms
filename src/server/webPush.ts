import * as webpush from 'web-push';
import fs from 'fs';
import path from 'path';
import { getMongoDb, isMongoConfigured } from '@/server/mongodb';

const COLLECTION_NAME = 'push_subscriptions';
const LOCAL_SUBS_PATH = path.join(process.cwd(), 'data', 'push-subscriptions.json');
const IS_TEST_ENV = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

export interface StoredPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  portal?: string;
  createdAt?: string;
}

let vapidConfigured = false;

export function isWebPushConfigured(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  return Boolean(pub && priv);
}

function ensureVapid(): boolean {
  if (!isWebPushConfigured()) return false;
  if (vapidConfigured) return true;
  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'mailto:booking@paramountplaceng.com';
  webpush.setVapidDetails(
    subject,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim(),
    process.env.VAPID_PRIVATE_KEY!.trim()
  );
  vapidConfigured = true;
  return true;
}

function readLocalSubs(): StoredPushSubscription[] {
  try {
    if (fs.existsSync(LOCAL_SUBS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_SUBS_PATH, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function writeLocalSubs(subs: StoredPushSubscription[]): void {
  try {
    const dir = path.dirname(LOCAL_SUBS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_SUBS_PATH, JSON.stringify(subs, null, 2), 'utf8');
  } catch {
    // ignore read-only FS
  }
}

export async function savePushSubscription(sub: StoredPushSubscription): Promise<void> {
  if (IS_TEST_ENV) return;
  const record: StoredPushSubscription = {
    endpoint: sub.endpoint,
    expirationTime: sub.expirationTime ?? null,
    keys: sub.keys,
    portal: sub.portal || 'room_staff',
    createdAt: new Date().toISOString(),
  };

  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        await mongoDb
          .collection<StoredPushSubscription & { _id: string }>(COLLECTION_NAME)
          .updateOne(
            { _id: record.endpoint },
            { $set: { ...record, _id: record.endpoint } },
            { upsert: true }
          );
        return;
      }
    } catch (err) {
      console.error('[webPush] MongoDB save failed, using local fallback:', err);
    }
  }

  const current = readLocalSubs().filter((s) => s.endpoint !== record.endpoint);
  current.push(record);
  writeLocalSubs(current);
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  if (IS_TEST_ENV) return;
  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        await mongoDb.collection<{ _id: string }>(COLLECTION_NAME).deleteOne({ _id: endpoint });
        return;
      }
    } catch {
      // fall through
    }
  }
  writeLocalSubs(readLocalSubs().filter((s) => s.endpoint !== endpoint));
}

async function listPushSubscriptions(): Promise<StoredPushSubscription[]> {
  if (IS_TEST_ENV) return [];
  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        return await mongoDb.collection<StoredPushSubscription>(COLLECTION_NAME).find({}).toArray();
      }
    } catch (err) {
      console.error('[webPush] MongoDB read failed, using local fallback:', err);
    }
  }
  return readLocalSubs();
}

export async function sendStaffPushNotification(payload: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  includeAdmin?: boolean;
  targetPortal?: 'room_staff' | 'admin' | 'all';
  endpointOnly?: string;
}): Promise<{ sent: number; failed: number }> {
  if (IS_TEST_ENV || !ensureVapid()) {
    return { sent: 0, failed: 0 };
  }

  const allSubs = await listPushSubscriptions();
  let subs: StoredPushSubscription[];
  if (payload.endpointOnly) {
    subs = allSubs.filter((s) => s.endpoint === payload.endpointOnly);
  } else if (payload.targetPortal === 'admin') {
    subs = allSubs.filter((s) => s.portal === 'admin');
  } else if (payload.targetPortal === 'all' || payload.includeAdmin) {
    subs = allSubs;
  } else {
    // Immediate reservation pushes target Room Staff only (never sent to Admin unless explicitly escalated)
    subs = allSubs.filter((s) => s.portal !== 'admin');
  }
  if (subs.length === 0) return { sent: 0, failed: 0 };

  const defaultUrl = payload.targetPortal === 'admin' ? '/admin' : '/room-staff';
  const jsonPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || defaultUrl,
    tag: payload.tag || 'paramount-reservation-alert',
  });

  let sent = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          jsonPayload,
          { TTL: 120, urgency: 'high' }
        );
        sent += 1;
      } catch (err: any) {
        failed += 1;
        // Clean up expired / unsubscribed browser endpoints automatically
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await removePushSubscription(sub.endpoint);
        }
      }
    })
  );

  return { sent, failed };
}
