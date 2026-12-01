import type { SupabaseClient } from '@supabase/supabase-js';

export const PHOTO_BUCKET = 'gift-photos';
const MAX_EDGE = 1400;

/**
 * Shrinks a photo from a phone or camera to at most 1400 px on the long edge
 * (keeping the EXIF orientation), then uploads it to the public gift-photos
 * bucket. Returns the public URL to store in gifts.image_url.
 */
export async function uploadGiftPhoto(client: SupabaseClient, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.');

  const blob = await shrink(file);
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const path = `${crypto.randomUUID()}.${ext}`;

  const { error } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) throw new Error(error.message.includes('row-level security') ? 'Only the owner account can upload photos.' : error.message);

  return client.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

async function shrink(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // HEIC on some browsers, or a broken file: upload as-is if the bucket accepts it.
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024) return file;
    throw new Error('This photo format can’t be read here. Try a JPG or PNG.');
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser can’t process photos.');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const encode = (type: string, q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
  // Safari before 17 silently returns PNG for WebP; fall back to JPEG then.
  const webp = await encode('image/webp', 0.84);
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await encode('image/jpeg', 0.86);
  if (jpeg) return jpeg;
  throw new Error('This browser can’t process photos.');
}

/** Shop link used when the owner leaves “Link” empty. */
export const shoppingSearch = (title: string) =>
  `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(title.trim()).replace(/%20/g, '+')}`;
