import { getSupabaseCredentials } from '@/lib/storage-mode';

// Wakeelak bio-hub counters, fully separate from Jusur Investment content.
// Stored in one dedicated row (id 90210) of the generic content_store table;
// the investment site only ever reads/writes id=1. Increments use
// compare-and-swap on updated_at so concurrent hits never lose a count.
const ROW_ID = 90210;
export const COUNTER_KEY_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

type Counters = Record<string, number>;

function cfg() {
  const c = getSupabaseCredentials();
  if (!c) throw new Error('Supabase credentials are missing');
  return c;
}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  const c = cfg();
  return fetch(`${c.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: c.key,
      Authorization: `Bearer ${c.key}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
}

async function readRow(): Promise<{ counters: Counters; updatedAt: string } | null> {
  const res = await rest(`content_store?id=eq.${ROW_ID}&select=content,updated_at`);
  if (!res.ok) throw new Error(`counter read failed: HTTP ${res.status}`);
  const rows = (await res.json()) as Array<{ content: { counters?: Counters }; updated_at: string }>;
  if (!rows.length) return null;
  return { counters: rows[0].content?.counters || {}, updatedAt: rows[0].updated_at };
}

export async function getWakeelakCounters(): Promise<Counters> {
  const row = await readRow();
  return row ? row.counters : {};
}

export async function incrementWakeelakCounter(key: string): Promise<number> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const row = await readRow();
    const now = new Date().toISOString();
    if (!row) {
      const res = await rest('content_store', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ id: ROW_ID, content: { counters: { [key]: 1 } }, updated_at: now }),
      });
      if (!res.ok) throw new Error(`counter create failed: HTTP ${res.status}`);
      const rows = (await res.json()) as unknown[];
      if (rows.length) return 1;
      continue; // another request created it first; retry as update
    }
    const next: Counters = { ...row.counters, [key]: (row.counters[key] || 0) + 1 };
    const res = await rest(
      `content_store?id=eq.${ROW_ID}&updated_at=eq.${encodeURIComponent(row.updatedAt)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ content: { counters: next }, updated_at: now }),
      }
    );
    if (!res.ok) throw new Error(`counter update failed: HTTP ${res.status}`);
    const rows = (await res.json()) as unknown[];
    if (rows.length) return next[key];
    // CAS lost a race; re-read and retry
  }
  throw new Error('counter update conflicted repeatedly');
}

const ALLOWED_ORIGINS = new Set(['https://muse.ai', 'https://www.muse.ai']);

export function counterCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}
