import { NextResponse } from 'next/server';
import { readMenuData, writeMenuOverridesAtomic } from '@/server/menuDb';
import { requirePortalSession } from '@/server/portalGuard';
import { appendStaffLog } from '@/server/staffLogs';

const MAX_VALUE_BYTES = 140_000; // Guard against bloated base64 uploads (> ~140 KB per field)

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const isFresh = searchParams.get('fresh') === '1';

  const { categories, dishes, overrides, source, etag } = await readMenuData();

  const ifNoneMatch = req.headers.get('if-none-match');
  if (!isFresh && ifNoneMatch && ifNoneMatch.trim() === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': 'public, max-age=5, s-maxage=15, stale-while-revalidate=60',
      },
    });
  }

  return NextResponse.json(
    { categories, dishes, overrides, source },
    {
      headers: {
        ETag: etag,
        'Cache-Control': isFresh
          ? 'no-store, max-age=0'
          : 'public, max-age=5, s-maxage=15, stale-while-revalidate=60',
      },
    }
  );
}

export async function POST(req: Request) {
  const guard = await requirePortalSession(req, ['admin', 'menu_admin']);
  if (!guard.ok) return guard.response;

  let body: { updates?: Record<string, string | null> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const rawUpdates = body?.updates;
  if (!rawUpdates || typeof rawUpdates !== 'object' || Array.isArray(rawUpdates)) {
    return NextResponse.json(
      { error: 'Expected { updates: Record<string, string | null> } with dirty keys only.' },
      { status: 400 }
    );
  }

  const sanitized: Record<string, string | null> = {};
  for (const [key, val] of Object.entries(rawUpdates)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.length > 180) continue;

    if (val === null) {
      sanitized[cleanKey] = null;
      continue;
    }

    const strVal = String(val);
    if (Buffer.byteLength(strVal, 'utf8') > MAX_VALUE_BYTES) {
      return NextResponse.json(
        {
          error: `Value for "${cleanKey}" is too large (${Math.round(Buffer.byteLength(strVal, 'utf8') / 1024)} KB). Use a hosted https:// image URL or compress below 360px.`,
        },
        { status: 413 }
      );
    }
    sanitized[cleanKey] = strVal;
  }

  const result = await writeMenuOverridesAtomic(sanitized);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.warning || 'Failed to save menu changes.' },
      { status: 503 }
    );
  }

  if (result.savedKeys.length > 0) {
    await appendStaffLog({
      actorUsername: guard.actor.username,
      actorName: guard.actor.displayName,
      portal: guard.actor.portal,
      category: 'stock',
      action: 'Updated Live Menu',
      details: `Saved ${result.savedKeys.length} atomic menu change${result.savedKeys.length === 1 ? '' : 's'} (${result.savedKeys.slice(0, 5).join(', ')}${result.savedKeys.length > 5 ? ', ...' : ''}).`,
      targetRef: 'Menu Catalog',
    });
  }

  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}
