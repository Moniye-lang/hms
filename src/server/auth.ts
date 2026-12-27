import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET?.trim() || 'paramount-dev-jwt-secret-change-in-prod';
const TOKEN_PEPPER = process.env.TOKEN_HASH_PEPPER?.trim() || 'paramount-dev-pepper';

if (process.env.NODE_ENV === 'production' && !process.env.VITEST) {
  if (!process.env.JWT_SECRET?.trim() || process.env.JWT_SECRET.trim().length < 16) {
    console.error('[SECURITY] JWT_SECRET is not securely configured in production!');
  }
  if (!process.env.TOKEN_HASH_PEPPER?.trim() || process.env.TOKEN_HASH_PEPPER.trim().length < 16) {
    console.error('[SECURITY] TOKEN_HASH_PEPPER is not securely configured in production!');
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateManageToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(rawToken: string): string {
  return crypto
    .createHmac('sha256', TOKEN_PEPPER)
    .update(rawToken)
    .digest('hex');
}

export interface StaffJwtPayload {
  sub: string;
  email: string;
  role: 'admin' | 'front_desk' | 'housekeeping';
  exp: number;
}

export function signJwt(payload: Omit<StaffJwtPayload, 'exp'>, ttlSeconds = 60 * 60 * 8): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyJwt(token: string): StaffJwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${body}`)
      .digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as StaffJwtPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
