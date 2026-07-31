import { headers } from 'next/headers';
import { auth, type Session } from './auth';

/**
 * Gardes d'accès. Elles s'exécutent côté serveur, à chaque requête.
 *
 * Règle : aucune page ni action sensible ne lit le rôle depuis le client.
 * Le rôle vient de la session, elle-même relue en base.
 */

export class AccessError extends Error {
  constructor(
    message: string,
    readonly status: 401 | 403,
  ) {
    super(message);
    this.name = 'AccessError';
  }
}

export async function getSession(): Promise<Session | null> {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    throw new AccessError('Connexion requise.', 401);
  }
  if (session.user.suspendedAt) {
    throw new AccessError('Ce compte est suspendu.', 403);
  }
  return session;
}

export async function requireSeller(): Promise<Session> {
  const session = await requireUser();
  if (session.user.role !== 'vendeur' && session.user.role !== 'admin') {
    throw new AccessError('Accès réservé aux vendeurs.', 403);
  }
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await requireUser();
  if (session.user.role !== 'admin') {
    throw new AccessError('Accès réservé aux administrateurs.', 403);
  }
  return session;
}
