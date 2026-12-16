import { NextResponse } from 'next/server';
import { list } from '@vercel/blob';

// Always list live from Blob storage — never prerender this response
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json({ photos: [], cursor: null, note: 'no blob store connected' });
    }
    const { searchParams } = new URL(req.url);
    const cursor = searchParams.get('cursor') || undefined;
    const g = searchParams.get('g') || '';
    const prefix = g === 'cindy' || g === 'holiday26' || g === 'growth26' || /^site-[a-z0-9-]{2,32}$/.test(g) ? `${g}/` : 'gallery/';
    const { blobs, cursor: next, hasMore } = await list({ prefix, limit: 40, cursor });
    return NextResponse.json({
      photos: blobs.map((b) => ({ url: b.url, name: b.pathname.split('/').pop() })),
      cursor: hasMore ? next : null,
    });
  } catch (e) {
    return NextResponse.json({ photos: [], cursor: null, error: e instanceof Error ? e.message : 'list failed' });
  }
}
