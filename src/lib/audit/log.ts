import { db, schema } from '@/lib/db';

/**
 * Journal d'audit — toute action privilégiée (création/modification/
 * suppression de données, changement de statut, décision de confiance)
 * laisse une trace : qui, quoi, sur quelle cible, quand. Partagé entre
 * acheteurs, vendeurs et admins — `actorId` distingue qui a agi.
 */
export async function logAuditEvent(
  actorId: string,
  action: string,
  targetType: string,
  targetId: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await db.insert(schema.auditLog).values({
    actorId,
    action,
    targetType,
    targetId,
    metadata: metadata ? JSON.stringify(metadata) : null,
  });
}
