import { NextResponse } from 'next/server';
import {
  MAX_COVER_BYTES,
  MAX_VIDEO_BYTES,
  bridgeAuthorized,
  saveDelivery,
} from '@/lib/wakeelak-bridge';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const text = (v: FormDataEntryValue | null, max: number) =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'expected multipart/form-data' }, { status: 400 });
  }
  if (!bridgeAuthorized(req, text(form.get('token'), 200))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const tool = text(form.get('tool'), 200);
  const caption = text(form.get('caption'), 4000);
  const voiceover = text(form.get('voiceover'), 8000);
  const report = text(form.get('report'), 16000);
  const video = form.get('video');
  const cover = form.get('cover');
  if (!tool) return NextResponse.json({ error: 'tool is required' }, { status: 400 });
  if (!(video instanceof File) || video.size === 0) {
    return NextResponse.json({ error: 'video file is required' }, { status: 400 });
  }
  if (video.size > MAX_VIDEO_BYTES) {
    return NextResponse.json(
      { error: `video exceeds ${MAX_VIDEO_BYTES / 1024 / 1024}MB limit` },
      { status: 413 }
    );
  }
  const videoBuf = Buffer.from(await video.arrayBuffer());
  // MP4 magic: bytes 4-8 are "ftyp".
  if (videoBuf.length < 12 || videoBuf.subarray(4, 8).toString('ascii') !== 'ftyp') {
    return NextResponse.json({ error: 'video must be a real MP4 file' }, { status: 400 });
  }
  let coverBuf: Buffer | undefined;
  let coverName: string | undefined;
  let coverType: string | undefined;
  if (cover instanceof File && cover.size > 0) {
    if (cover.size > MAX_COVER_BYTES) {
      return NextResponse.json({ error: 'cover exceeds 5MB limit' }, { status: 413 });
    }
    if (!['image/jpeg', 'image/png'].includes(cover.type)) {
      return NextResponse.json({ error: 'cover must be JPEG or PNG' }, { status: 400 });
    }
    coverBuf = Buffer.from(await cover.arrayBuffer());
    coverName = cover.name || 'cover.jpg';
    coverType = cover.type;
  }
  try {
    const meta = await saveDelivery({
      tool,
      caption,
      voiceover,
      report,
      videoName: video.name || 'video.mp4',
      video: videoBuf,
      coverName,
      cover: coverBuf,
      coverType,
    });
    return NextResponse.json({ ok: true, delivery: meta }, { status: 201 });
  } catch (e) {
    console.error('bridge upload error:', e);
    return NextResponse.json({ error: 'upload failed, try again' }, { status: 503 });
  }
}
