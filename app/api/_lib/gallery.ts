import { put } from '@vercel/blob';

// Saves a generated booth photo into a gallery bucket (Vercel Blob).
// Keys use an inverted timestamp so lexicographic listing = newest first.
// Silently does nothing until a Blob store is connected to the project.
// prefix 'gallery' = the offsite event gallery; 'cindy' = Cindy's gallery
// (the upload booths).
const PREFIX_RE = /^(gallery|cindy|holiday26|growth26|site-[a-z0-9-]{2,32})$/;

export async function saveToGallery(
  b64: string,
  theme: string,
  prefix: string = 'gallery'
): Promise<void> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  if (!PREFIX_RE.test(prefix)) prefix = 'gallery';
  const key = `${prefix}/${String(1e13 - Date.now()).padStart(13, '0')}_${theme}.png`;
  await put(key, Buffer.from(b64, 'base64'), {
    access: 'public',
    contentType: 'image/png',
    addRandomSuffix: true,
  });
}
