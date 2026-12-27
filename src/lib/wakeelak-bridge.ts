import { createHash, randomUUID, timingSafeEqual } from 'crypto';
import { getSupabaseCredentials } from '@/lib/storage-mode';

// Delivery bridge between an external video-making agent and Muse.
// Files live in a private Supabase Storage bucket on the same project;
// fully separate from Jusur Investment content and the wakeelak counters.
// Auth is a shared secret in the WAKEELAK_BRIDGE_TOKEN env var (never in code).
const BUCKET = 'wakeelak-bridge';
export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
export const MAX_COVER_BYTES = 5 * 1024 * 1024;
export const DELIVERY_ID_RE = /^[a-z0-9-]{8,64}$/;

export interface DeliveryMeta {
  id: string;
  tool: string;
  caption: string;
  voiceover: string;
  report: string;
  status: 'new' | 'received' | 'published';
  createdAt: string;
  updatedAt: string;
  video: { name: string; size: number; sha256: string };
  cover: { name: string; size: number; sha256: string } | null;
}

export function bridgeAuthorized(req: Request, formToken?: string | null): boolean {
  const expected = (process.env.WAKEELAK_BRIDGE_TOKEN || '').trim();
  if (!expected) return false;
  const auth = req.headers.get('authorization') || '';
  const provided =
    (auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '') ||
    (req.headers.get('x-bridge-token') || '').trim() ||
    (formToken || '').trim();
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function cfg() {
  const c = getSupabaseCredentials();
  if (!c) throw new Error('Supabase credentials are missing');
  return c;
}

async function storage(path: string, init: RequestInit = {}): Promise<Response> {
  const c = cfg();
  return fetch(`${c.url}/storage/v1/${path}`, {
    ...init,
    headers: {
      apikey: c.key,
      Authorization: `Bearer ${c.key}`,
      ...(init.headers || {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(120000),
  });
}

let bucketReady = false;
async function ensureBucket(): Promise<void> {
  if (bucketReady) return;
  const res = await storage('bucket', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: false,
      file_size_limit: MAX_VIDEO_BYTES,
      allowed_mime_types: ['video/mp4', 'image/jpeg', 'image/png', 'application/json'],
    }),
  });
  // 200 created; 400/409 already exists — both fine.
  if (!res.ok && res.status !== 400 && res.status !== 409) {
    throw new Error(`bucket create failed: HTTP ${res.status}`);
  }
  bucketReady = true;
}

async function putObject(path: string, body: Buffer, contentType: string): Promise<void> {
  await ensureBucket();
  const res = await storage(`object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': contentType, 'x-upsert': 'true' },
    body: new Uint8Array(body),
  });
  if (!res.ok) throw new Error(`upload ${path} failed: HTTP ${res.status}`);
}

async function getObject(path: string): Promise<Response> {
  await ensureBucket();
  return storage(`object/${BUCKET}/${path}`);
}

const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');

export async function saveDelivery(input: {
  tool: string;
  caption: string;
  voiceover: string;
  report: string;
  videoName: string;
  video: Buffer;
  coverName?: string;
  cover?: Buffer;
  coverType?: string;
}): Promise<DeliveryMeta> {
  const id = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const meta: DeliveryMeta = {
    id,
    tool: input.tool,
    caption: input.caption,
    voiceover: input.voiceover,
    report: input.report,
    status: 'new',
    createdAt: now,
    updatedAt: now,
    video: { name: input.videoName, size: input.video.length, sha256: sha256(input.video) },
    cover:
      input.cover && input.coverName
        ? { name: input.coverName, size: input.cover.length, sha256: sha256(input.cover) }
        : null,
  };
  await putObject(`deliveries/${id}/video.mp4`, input.video, 'video/mp4');
  if (input.cover) {
    const ext = input.coverType === 'image/png' ? 'png' : 'jpg';
    await putObject(`deliveries/${id}/cover.${ext}`, input.cover, input.coverType || 'image/jpeg');
  }
  await putObject(
    `deliveries/${id}/meta.json`,
    Buffer.from(JSON.stringify(meta, null, 2)),
    'application/json'
  );
  return meta;
}

export async function listDeliveries(): Promise<DeliveryMeta[]> {
  await ensureBucket();
  const res = await storage(`object/list/${BUCKET}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: 'deliveries', limit: 200, offset: 0 }),
  });
  if (!res.ok) throw new Error(`list failed: HTTP ${res.status}`);
  const entries = (await res.json()) as Array<{ name: string; id: string | null }>;
  const ids = entries.filter((e) => !e.id).map((e) => e.name).filter((n) => DELIVERY_ID_RE.test(n));
  const metas: DeliveryMeta[] = [];
  for (const id of ids) {
    const m = await readMeta(id);
    if (m) metas.push(m);
  }
  return metas.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function readMeta(id: string): Promise<DeliveryMeta | null> {
  const res = await getObject(`deliveries/${id}/meta.json`);
  if (!res.ok) return null;
  return (await res.json()) as DeliveryMeta;
}

export async function downloadDeliveryFile(
  id: string,
  file: string
): Promise<{ body: ArrayBuffer; contentType: string } | null> {
  const meta = await readMeta(id);
  if (!meta) return null;
  let path: string;
  let contentType: string;
  if (file === 'video.mp4') {
    path = `deliveries/${id}/video.mp4`;
    contentType = 'video/mp4';
  } else if (file === 'cover.jpg' || file === 'cover.png') {
    if (!meta.cover) return null;
    const ext = meta.cover.name.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    path = `deliveries/${id}/cover.${ext}`;
    contentType = ext === 'png' ? 'image/png' : 'image/jpeg';
  } else if (file === 'meta.json') {
    path = `deliveries/${id}/meta.json`;
    contentType = 'application/json';
  } else {
    return null;
  }
  const res = await getObject(path);
  if (!res.ok) return null;
  return { body: await res.arrayBuffer(), contentType };
}

export async function setDeliveryStatus(
  id: string,
  status: DeliveryMeta['status']
): Promise<DeliveryMeta | null> {
  const meta = await readMeta(id);
  if (!meta) return null;
  meta.status = status;
  meta.updatedAt = new Date().toISOString();
  await putObject(
    `deliveries/${id}/meta.json`,
    Buffer.from(JSON.stringify(meta, null, 2)),
    'application/json'
  );
  return meta;
}

export async function deleteDelivery(id: string): Promise<boolean> {
  const meta = await readMeta(id);
  if (!meta) return false;
  const prefixes = [
    `deliveries/${id}/video.mp4`,
    `deliveries/${id}/cover.jpg`,
    `deliveries/${id}/cover.png`,
    `deliveries/${id}/meta.json`,
  ];
  const res = await storage(`object/${BUCKET}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes }),
  });
  if (!res.ok) throw new Error(`delete failed: HTTP ${res.status}`);
  return true;
}
