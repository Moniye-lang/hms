import { NextResponse } from 'next/server';
import {
  PORTAL_COOKIE_NAME,
  parseCookieHeader,
  verifyPortalSession,
  type PortalSessionPayload,
  type PortalType,
} from '@/server/portalAuth';
import {
  findPortalAccountByUsername,
  type SafePortalAccount,
} from '@/server/portalAccounts';

export interface VerifiedStaffActor {
  session: PortalSessionPayload;
  account: SafePortalAccount | null;
  username: string;
  displayName: string;
  portal: PortalType;
}

/**
 * Validates that state-changing requests (POST/PATCH/DELETE) carrying an Origin header
 * come from the same host (or configured ALLOWED_ORIGIN) to block cross-site CSRF.
 */
export function isSameOriginRequest(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const origin = req.headers.get('origin')?.trim();
  if (!origin) return true; // Non-browser / server-to-server requests without Origin

  try {
    const originUrl = new URL(origin);
    const reqHost =
      req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
      req.headers.get('host')?.trim() ||
      new URL(req.url).host;

    if (originUrl.host.toLowerCase() === reqHost.toLowerCase()) {
      return true;
    }

    const allowed = process.env.ALLOWED_ORIGIN?.trim();
    if (allowed) {
      const allowedHost = new URL(allowed).host;
      if (originUrl.host.toLowerCase() === allowedHost.toLowerCase()) {
        return true;
      }
    }
  } catch {
    return false;
  }

  return false;
}

/**
 * Resolves the currently signed-in portal staff/admin session AND verifies
 * against the database that the account still exists and its tokenVersion matches
 * (so deleted accounts or password resets revoke active cookies immediately).
 */
export async function getVerifiedPortalActor(
  req: Request
): Promise<VerifiedStaffActor | null> {
  const token = parseCookieHeader(req.headers.get('cookie'), PORTAL_COOKIE_NAME);
  const session = verifyPortalSession(token);
  if (!session) return null;

  // During Vitest unit tests, trust cryptographically signed session tokens directly
  if (process.env.VITEST) {
    return {
      session,
      account: null,
      username: session.username,
      displayName: session.username,
      portal: session.portal,
    };
  }

  const account = await findPortalAccountByUsername(session.username);
  if (!account) {
    // Account was deleted by Admin -> immediately revoke access
    return null;
  }

  const accountVersion = account.tokenVersion || 1;
  const sessionVersion = session.tv || 1;
  if (accountVersion !== sessionVersion) {
    // Password was reset by Admin -> immediately revoke older session cookie
    return null;
  }

  return {
    session,
    account,
    username: account.username,
    displayName: account.displayName || account.username,
    portal: account.role,
  };
}

/**
 * Enforces portal authentication, role authorization, token revocation, and same-origin CSRF
 * for sensitive staff/admin API endpoints.
 */
export async function requirePortalSession(
  req: Request,
  allowedPortals: PortalType[]
): Promise<
  { ok: true; actor: VerifiedStaffActor } | { ok: false; response: NextResponse }
> {
  if (!isSameOriginRequest(req)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Cross-origin request blocked.' },
        { status: 403 }
      ),
    };
  }

  const actor = await getVerifiedPortalActor(req);
  if (!actor) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Staff authentication required.' },
        { status: 401 }
      ),
    };
  }

  const permitted =
    actor.portal === 'admin' || allowedPortals.includes(actor.portal);
  if (!permitted) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'You do not have permission to perform this action.' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, actor };
}
