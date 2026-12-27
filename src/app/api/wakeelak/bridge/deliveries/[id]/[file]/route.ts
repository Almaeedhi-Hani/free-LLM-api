import { NextResponse } from 'next/server';
import { DELIVERY_ID_RE, bridgeAuthorized, downloadDeliveryFile } from '@/lib/wakeelak-bridge';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req: Request, ctx: { params: Promise<{ id: string; file: string }> }) {
  if (!bridgeAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const { id, file } = await ctx.params;
  if (!DELIVERY_ID_RE.test(id)) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 });
  }
  try {
    const found = await downloadDeliveryFile(id, file);
    if (!found) return NextResponse.json({ error: 'not found' }, { status: 404 });
    return new NextResponse(found.body, {
      headers: {
        'Content-Type': found.contentType,
        'Content-Disposition': `attachment; filename="${file}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    console.error('bridge download error:', e);
    return NextResponse.json({ error: 'download unavailable' }, { status: 503 });
  }
}
