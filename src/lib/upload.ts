import { db } from './supabase';

export const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_BYTES = 5 * 1024 * 1024;

export function validateImage(f: File): 'type' | 'size' | null {
  if (!ALLOWED.includes(f.type)) return 'type';
  if (f.size > MAX_BYTES) return 'size';
  return null;
}

/** Uploads into `<user_id>/<random>.<ext>`; storage policies reject any other path. */
export async function uploadImage(bucket: string, userId: string, file: File): Promise<string> {
  const bad = validateImage(file);
  if (bad) throw new Error(bad === 'type' ? 'Invalid image type (JPEG/PNG/WebP)' : 'Image larger than 5 MB');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db().storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}
export const removeImage = (bucket: string, path: string) => db().storage.from(bucket).remove([path]);
