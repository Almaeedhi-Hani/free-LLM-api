import { NextResponse } from 'next/server';
import { counterCorsHeaders, getWakeelakCounters } from '@/lib/wakeelak-counters';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: counterCorsHeaders(req) });
}

export async function GET(req: Request) {
  const headers = counterCorsHeaders(req);
  try {
    const counters = await getWakeelakCounters();
    return NextResponse.json({ counters }, { headers });
  } catch (e) {
    console.error('wakeelak counters get error:', e);
    return NextResponse.json({ error: 'counter unavailable' }, { status: 503, headers });
  }
}
