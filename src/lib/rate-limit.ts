import { sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

/**
 * Fenêtre fixe, compteur en base (voir `schema.ts` — `rateLimitHit`).
 * Correct quel que soit le nombre d'instances du serveur, contrairement à un
 * compteur en mémoire qui ne tiendrait pas sur du serverless multi-instance.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number = 60_000,
): Promise<boolean> {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const fullKey = `${key}:${windowMs}`;

  const [row] = await db
    .insert(schema.rateLimitHit)
    .values({ key: fullKey, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [schema.rateLimitHit.key, schema.rateLimitHit.windowStart],
      set: { count: sql`${schema.rateLimitHit.count} + 1` },
    })
    .returning({ count: schema.rateLimitHit.count });

  // Nettoyage opportuniste des fenêtres passées — évite un job planifié
  // séparé pour une table qui reste de toute façon petite.
  if (Math.random() < 0.01) {
    const cutoff = new Date(Date.now() - 24 * 60 * 60_000);
    await db.delete(schema.rateLimitHit).where(sql`${schema.rateLimitHit.windowStart} < ${cutoff}`);
  }

  return (row?.count ?? 0) <= limit;
}
