import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Stockage local temporaire (`public/uploads/products/`) — à remplacer par
 * un service de stockage (Vercel Blob, Cloudinary…) avant un déploiement
 * réel : le système de fichiers n'est pas persistant sur une plateforme
 * serverless.
 */

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads', 'products');
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export async function saveProductImage(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error(`Type d'image non accepté : ${file.type || 'inconnu'}.`);
  }
  if (file.size > MAX_SIZE_BYTES) {
    throw new Error('Image trop volumineuse (5 Mo maximum).');
  }

  await mkdir(UPLOAD_DIR, { recursive: true });

  const filename = `${randomUUID()}.${EXTENSION_BY_TYPE[file.type]}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, filename), buffer);

  return `/uploads/products/${filename}`;
}

/** `url` doit être un chemin retourné par `saveProductImage` — jamais une URL externe. */
export async function deleteProductImage(url: string): Promise<void> {
  if (!url.startsWith('/uploads/products/')) return;

  const filename = path.basename(url);
  try {
    await unlink(path.join(UPLOAD_DIR, filename));
  } catch {
    // Fichier déjà absent : pas une erreur pour l'appelant.
  }
}
