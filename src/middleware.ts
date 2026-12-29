import { NextResponse, type NextRequest } from 'next/server';

const PORTAL_COOKIE_NAME = 'paramount_portal_session';
const DEV_FALLBACK_SECRET = 'paramount-place-local-dev-portal-key-2026';

type PortalType = 'admin' | 'room_staff' | 'stock_staff' | 'menu_admin';

interface SessionPayload {
  portal: PortalType;
  username: string;
  exp: number;
  tv?: number;
}

function getSigningSecret(): string {
  const secret =
    (process.env.JWT_SECRET || '').trim() ||
    (process.env.TOKEN_HASH_PEPPER || '').trim();
  if (secret.length >= 16) return secret;
  return DEV_FALLBACK_SECRET;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function safeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyEdgePortalToken(token?: string): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(getSigningSecret()),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
    const expectedSig = bytesToBase64Url(new Uint8Array(mac));
    if (!safeEqualStr(sig, expectedSig)) return null;

    const parsed = JSON.parse(base64UrlToUtf8(encoded)) as SessionPayload;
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

function homeForPortal(portal: PortalType): string {
  if (portal === 'admin') return '/admin';
  if (portal === 'room_staff') return '/room-staff';
  if (portal === 'menu_admin') return '/menu-admin';
  return '/stock-staff';
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rawToken = request.cookies.get(PORTAL_COOKIE_NAME)?.value;
  const session = await verifyEdgePortalToken(rawToken);

  // Customers / unauthenticated visitors CANNOT enter /admin, /room-staff, /stock-staff, or /staff/*
  if (!session) {
    const homeUrl = new URL('/', request.url);
    return NextResponse.redirect(homeUrl);
  }

  // Enforce strict role-to-portal boundaries for signed-in staff
  if (pathname.startsWith('/admin') || pathname.startsWith('/staff/admin')) {
    if (session.portal !== 'admin') {
      return NextResponse.redirect(new URL(homeForPortal(session.portal), request.url));
    }
  } else if (pathname.startsWith('/room-staff') || pathname.startsWith('/staff/reception')) {
    if (session.portal !== 'admin' && session.portal !== 'room_staff') {
      return NextResponse.redirect(new URL(homeForPortal(session.portal), request.url));
    }
  } else if (pathname.startsWith('/stock-staff') || pathname.startsWith('/staff/inventory')) {
    if (session.portal !== 'admin' && session.portal !== 'stock_staff') {
      return NextResponse.redirect(new URL(homeForPortal(session.portal), request.url));
    }
  } else if (pathname.startsWith('/menu-admin')) {
    if (session.portal !== 'admin' && session.portal !== 'menu_admin') {
      return NextResponse.redirect(new URL(homeForPortal(session.portal), request.url));
    }
  } else if (pathname.startsWith('/staff')) {
    if (session.portal !== 'admin' && session.portal !== 'room_staff') {
      return NextResponse.redirect(new URL(homeForPortal(session.portal), request.url));
    }
  }

  const response = NextResponse.next();
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  response.headers.set('Cache-Control', 'no-store, max-age=0');
  return response;
}

export const config = {
  matcher: [
    '/admin',
    '/admin/:path*',
    '/room-staff',
    '/room-staff/:path*',
    '/stock-staff',
    '/stock-staff/:path*',
    '/menu-admin',
    '/menu-admin/:path*',
    '/staff',
    '/staff/:path*',
  ],
};
