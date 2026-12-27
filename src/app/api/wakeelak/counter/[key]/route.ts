import { NextResponse } from 'next/server';
import {
  COUNTER_KEY_RE,
  counterCorsHeaders,
  getWakeelakCounters,
  incrementWakeelakCounter,
} from '@/lib/wakeelak-counters';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: counterCorsHeaders(req) });
}

export async function GET(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const headers = counterCorsHeaders(req);
  if (!COUNTER_KEY_RE.test(key)) {
    return NextResponse.json({ error: 'invalid key' }, { status: 400, headers });
  }
  try {
    const counters = await getWakeelakCounters();
    return NextResponse.json({ key, value: counters[key] || 0 }, { headers });
  } catch (e) {
    console.error('wakeelak counter get error:', e);
    return NextResponse.json({ error: 'counter unavailable' }, { status: 503, headers });
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const headers = counterCorsHeaders(req);
  if (!COUNTER_KEY_RE.test(key)) {
    return NextResponse.json({ error: 'invalid key' }, { status: 400, headers });
  }
  try {
    const value = await incrementWakeelakCounter(key);
    return NextResponse.json({ key, value }, { headers });
  } catch (e) {
    console.error('wakeelak counter post error:', e);
    return NextResponse.json({ error: 'counter unavailable' }, { status: 503, headers });
  }
}
