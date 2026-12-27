import { NextResponse } from 'next/server';
import {
  DELIVERY_ID_RE,
  bridgeAuthorized,
  deleteDelivery,
  setDeliveryStatus,
} from '@/lib/wakeelak-bridge';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!bridgeAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const { id } = await ctx.params;
  if (!DELIVERY_ID_RE.test(id)) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 });
  }
  let status = '';
  try {
    const body = (await req.json()) as { status?: string };
    status = body.status || '';
  } catch {
    return NextResponse.json({ error: 'expected JSON {status}' }, { status: 400 });
  }
  if (!['new', 'received', 'published'].includes(status)) {
    return NextResponse.json({ error: 'status must be new|received|published' }, { status: 400 });
  }
  try {
    const meta = await setDeliveryStatus(id, status as 'new' | 'received' | 'published');
    if (!meta) return NextResponse.json({ error: 'not found' }, { status: 404 });
    return NextResponse.json({ ok: true, delivery: meta });
  } catch (e) {
    console.error('bridge status error:', e);
    return NextResponse.json({ error: 'status update failed' }, { status: 503 });
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!bridgeAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const { id } = await ctx.params;
  if (!DELIVERY_ID_RE.test(id)) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 });
  }
  try {
    const deleted = await deleteDelivery(id);
    if (!deleted) return NextResponse.json({ error: 'not found' }, { status: 404 });
    return NextResponse.json({ ok: true, deleted: id });
  } catch (e) {
    console.error('bridge delete error:', e);
    return NextResponse.json({ error: 'delete failed' }, { status: 503 });
  }
}
