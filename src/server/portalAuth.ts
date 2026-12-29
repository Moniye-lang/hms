import crypto from 'crypto';

export type PortalType = 'admin' | 'room_staff' | 'stock_staff' | 'menu_admin';

export const PORTAL_COOKIE_NAME = 'paramount_portal_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Shared deterministic fallback in local dev so Node routes & Edge middleware agree
const DEV_FALLBACK_SECRET = 'paramount-place-local-dev-portal-key-2026';

export interface PortalSessionPayload {
  portal: PortalType;
  username: string;
  exp: number;
  /** Token version for instant server-side revocation on password reset / delete */
  tv?: number;
}

export function getPortalSigningSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() || process.env.TOKEN_HASH_PEPPER?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production' && !process.env.VITEST) {
    console.error(
      '[SECURITY] JWT_SECRET is missing or shorter than 16 characters in production! Set JWT_SECRET in your environment variables.'
    );
  }
  return DEV_FALLBACK_SECRET;
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signPortalSession(payload: PortalSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getPortalSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyPortalSession(token?: string | null): PortalSessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getPortalSigningSecret())
    .update(encoded)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as PortalSessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (
      parsed.portal !== 'admin' &&
      parsed.portal !== 'room_staff' &&
      parsed.portal !== 'stock_staff' &&
      parsed.portal !== 'menu_admin'
    ) {
      return null;
    }
    if (typeof parsed.username !== 'string' || !parsed.username.trim()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function canSessionAccessPortal(
  session: PortalSessionPayload | null,
  requiredPortal: PortalType
): boolean {
  if (!session) return false;
  if (session.portal === 'admin') return true;
  return session.portal === requiredPortal;
}

export function createSessionExpiry(): number {
  return Date.now() + SESSION_TTL_MS;
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}
