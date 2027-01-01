import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getMongoDb, isMongoConfigured } from '@/server/mongodb';
import type { PortalType } from '@/server/portalAuth';

const COLLECTION_NAME = 'portal_accounts';
const LOCAL_FILE_PATH = path.join(process.cwd(), 'data', 'portal-accounts.json');

export interface PortalAccountRecord {
  id: string;
  username: string;
  displayName: string;
  role: PortalType;
  passwordHash: string;
  /** Incremented whenever password is reset so older cookies are revoked immediately */
  tokenVersion?: number;
  createdAt: string;
  updatedAt: string;
}

export type SafePortalAccount = Omit<PortalAccountRecord, 'passwordHash'>;

export function validateStrongPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

function hashSecretPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecretPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function readLocalAccounts(): PortalAccountRecord[] {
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

function writeLocalAccounts(accounts: PortalAccountRecord[]): void {
  try {
    const dir = path.dirname(LOCAL_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_FILE_PATH, JSON.stringify(accounts, null, 2), 'utf8');
  } catch {
    // ignore read-only FS
  }
}

async function getAllRawAccounts(): Promise<PortalAccountRecord[]> {
  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        const docs = await mongoDb
          .collection<PortalAccountRecord & { _id: string }>(COLLECTION_NAME)
          .find({})
          .sort({ createdAt: 1 })
          .toArray();
        return docs.map(({ _id: _unused, ...rest }) => rest);
      }
    } catch (err) {
      console.error('[portalAccounts] MongoDB read failed, using local fallback:', err);
    }
  }
  return readLocalAccounts();
}

export async function listPortalAccounts(): Promise<SafePortalAccount[]> {
  const all = await getAllRawAccounts();
  return all.map(({ passwordHash: _hidden, ...safe }) => safe);
}

export async function findPortalAccountByUsername(
  username: string
): Promise<SafePortalAccount | null> {
  const clean = username.trim().toLowerCase();
  if (!clean) return null;
  const all = await getAllRawAccounts();
  const found = all.find((a) => a.username.toLowerCase() === clean);
  if (!found) return null;
  const { passwordHash: _hidden, ...safe } = found;
  return safe;
}

export async function hasAnyAdminAccount(): Promise<boolean> {
  const all = await getAllRawAccounts();
  return all.some((a) => a.role === 'admin');
}

export async function createPortalAccount(input: {
  username: string;
  displayName: string;
  role: PortalType;
  password: string;
}): Promise<{ ok: true; account: SafePortalAccount } | { ok: false; error: string }> {
  const username = input.username.trim();
  const displayName = input.displayName.trim() || username;
  const password = input.password;

  if (username.length < 3) {
    return { ok: false, error: 'Username must be at least 3 characters.' };
  }
  const passwordErr = validateStrongPassword(password);
  if (passwordErr) {
    return { ok: false, error: passwordErr };
  }

  const all = await getAllRawAccounts();
  const duplicate = all.find((a) => a.username.toLowerCase() === username.toLowerCase());
  if (duplicate) {
    return { ok: false, error: `Username "${username}" already exists.` };
  }

  const now = new Date().toISOString();
  const record: PortalAccountRecord = {
    id: `acc-${crypto.randomBytes(6).toString('hex')}`,
    username,
    displayName,
    role: input.role,
    passwordHash: hashSecretPassword(password),
    tokenVersion: 1,
    createdAt: now,
    updatedAt: now,
  };

  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        await mongoDb
          .collection<PortalAccountRecord & { _id: string }>(COLLECTION_NAME)
          .insertOne({ ...record, _id: record.id });
        const { passwordHash: _h, ...safe } = record;
        return { ok: true, account: safe };
      }
    } catch (err) {
      console.error('[portalAccounts] MongoDB insert failed, using local fallback:', err);
    }
  }

  writeLocalAccounts([...all, record]);
  const { passwordHash: _h, ...safe } = record;
  return { ok: true, account: safe };
}

export async function updatePortalAccountPassword(
  id: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const passwordErr = validateStrongPassword(newPassword);
  if (passwordErr) {
    return { ok: false, error: passwordErr };
  }
  const passwordHash = hashSecretPassword(newPassword);
  const updatedAt = new Date().toISOString();

  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        const existing = await mongoDb
          .collection<PortalAccountRecord & { _id: string }>(COLLECTION_NAME)
          .findOne({ _id: id });
        if (!existing) return { ok: false, error: 'Account not found.' };
        const nextVersion = (existing.tokenVersion || 1) + 1;
        await mongoDb
          .collection<PortalAccountRecord & { _id: string }>(COLLECTION_NAME)
          .updateOne(
            { _id: id },
            { $set: { passwordHash, tokenVersion: nextVersion, updatedAt } }
          );
        return { ok: true };
      }
    } catch (err) {
      console.error('[portalAccounts] MongoDB update failed, using local fallback:', err);
    }
  }

  const all = readLocalAccounts();
  const idx = all.findIndex((a) => a.id === id);
  if (idx === -1) return { ok: false, error: 'Account not found.' };
  const nextVersion = (all[idx].tokenVersion || 1) + 1;
  all[idx] = { ...all[idx], passwordHash, tokenVersion: nextVersion, updatedAt };
  writeLocalAccounts(all);
  return { ok: true };
}

export async function updatePortalAccountDetails(
  id: string,
  updates: { displayName?: string; username?: string }
): Promise<{ ok: true; account: SafePortalAccount; usernameChanged: boolean } | { ok: false; error: string }> {
  const all = await getAllRawAccounts();
  const idx = all.findIndex((a) => a.id === id);
  if (idx === -1) return { ok: false, error: 'Account not found.' };

  const current = all[idx];
  const nextDisplayName =
    updates.displayName !== undefined ? updates.displayName.trim() : current.displayName;
  const nextUsername =
    updates.username !== undefined ? updates.username.trim() : current.username;

  if (!nextDisplayName) {
    return { ok: false, error: 'Display name cannot be empty.' };
  }
  if (nextUsername.length < 3) {
    return { ok: false, error: 'Username must be at least 3 characters.' };
  }

  const usernameChanged = nextUsername.toLowerCase() !== current.username.toLowerCase();
  if (usernameChanged) {
    const duplicate = all.find(
      (a) => a.id !== id && a.username.toLowerCase() === nextUsername.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `Username "${nextUsername}" is already in use.` };
    }
  }

  const updatedAt = new Date().toISOString();
  const nextVersion = usernameChanged
    ? (current.tokenVersion || 1) + 1
    : current.tokenVersion || 1;

  const updatedRecord: PortalAccountRecord = {
    ...current,
    displayName: nextDisplayName,
    username: nextUsername,
    tokenVersion: nextVersion,
    updatedAt,
  };

  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        await mongoDb
          .collection<PortalAccountRecord & { _id: string }>(COLLECTION_NAME)
          .updateOne(
            { _id: id },
            {
              $set: {
                displayName: nextDisplayName,
                username: nextUsername,
                tokenVersion: nextVersion,
                updatedAt,
              },
            }
          );
        const { passwordHash: _h, ...safe } = updatedRecord;
        return { ok: true, account: safe, usernameChanged };
      }
    } catch (err) {
      console.error('[portalAccounts] MongoDB update failed, using local fallback:', err);
    }
  }

  all[idx] = updatedRecord;
  writeLocalAccounts(all);
  const { passwordHash: _h, ...safe } = updatedRecord;
  return { ok: true, account: safe, usernameChanged };
}

export async function deletePortalAccount(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const all = await getAllRawAccounts();
  const target = all.find((a) => a.id === id);
  if (!target) return { ok: false, error: 'Account not found.' };

  if (target.role === 'admin') {
    const adminCount = all.filter((a) => a.role === 'admin').length;
    if (adminCount <= 1) {
      return { ok: false, error: 'Cannot delete the only Admin account.' };
    }
  }

  if (isMongoConfigured()) {
    try {
      const mongoDb = await getMongoDb();
      if (mongoDb) {
        await mongoDb.collection<{ _id: string }>(COLLECTION_NAME).deleteOne({ _id: id });
        return { ok: true };
      }
    } catch (err) {
      console.error('[portalAccounts] MongoDB delete failed, using local fallback:', err);
    }
  }

  writeLocalAccounts(all.filter((a) => a.id !== id));
  return { ok: true };
}

export async function verifyDbPortalLogin(
  requiredPortal: PortalType | 'auto',
  usernameInput: string,
  passwordInput: string
): Promise<
  | { ok: true; account: SafePortalAccount }
  | { ok: false; needsAdminSetup?: boolean; wrongPortal?: boolean }
> {
  const all = await getAllRawAccounts();
  if (!all.some((a) => a.role === 'admin')) {
    return { ok: false, needsAdminSetup: true };
  }

  const u = usernameInput.trim().toLowerCase();
  const matched = all.find((a) => a.username.toLowerCase() === u);
  if (!matched || !verifySecretPassword(passwordInput, matched.passwordHash)) {
    return { ok: false };
  }

  if (requiredPortal !== 'auto') {
    // Admin can enter any portal; staff accounts can only enter their assigned portal
    const allowed = matched.role === 'admin' || matched.role === requiredPortal;
    if (!allowed) {
      return { ok: false, wrongPortal: true };
    }
  }

  const { passwordHash: _h, ...safe } = matched;
  return { ok: true, account: safe };
}
