import { NextResponse } from 'next/server';
import { bridgeAuthorized, listDeliveries } from '@/lib/wakeelak-bridge';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!bridgeAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    const deliveries = await listDeliveries();
    return NextResponse.json({ ok: true, count: deliveries.length, deliveries });
  } catch (e) {
    console.error('bridge list error:', e);
    return NextResponse.json({ error: 'list unavailable' }, { status: 503 });
  }
}
