import crypto from 'crypto';

export type PortalType = 'admin' | 'room_staff' | 'stock_staff';

export const PORTAL_COOKIE_NAME = 'paramount_portal_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface PortalSessionPayload {
  portal: PortalType;
  username: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() || process.env.TOKEN_HASH_PEPPER?.trim();
  if (secret && secret.length >= 16) return secret;
  // Ephemeral fallback if JWT_SECRET hasn't been set yet (invalidates on server restart)
  return crypto.createHash('sha256').update(process.cwd() + ':paramount-portal').digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signPortalSession(payload: PortalSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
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
    .createHmac('sha256', getSigningSecret())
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
      parsed.portal !== 'stock_staff'
    ) {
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
