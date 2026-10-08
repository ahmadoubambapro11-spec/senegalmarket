import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db, schema } from './db';

/**
 * Le rôle et le statut de suspension sont marqués `input: false` :
 * Better Auth refuse alors toute tentative de les définir depuis une requête
 * client, à l'inscription comme à la mise à jour du profil.
 *
 * Seule une action serveur privilégiée (promotion d'un admin, validation d'un
 * vendeur) peut les écrire, en passant directement par Drizzle.
 *
 * C'est la correction structurelle de la faille qui permettait, dans
 * l'application précédente, à n'importe quel inscrit de se déclarer admin.
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'acheteur',
        input: false,
      },
      phone: {
        type: 'string',
        required: false,
        input: true,
      },
      locale: {
        type: 'string',
        required: false,
        defaultValue: 'fr',
        input: true,
      },
      suspendedAt: {
        type: 'date',
        required: false,
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  // Domaine généré à chaque lancement du tunnel ngrok utilisé pour montrer
  // le projet en local à des collaborateurs — sinon Better Auth rejette les
  // requêtes avec « Invalid Origin » (vérifié plus tôt dans ce même projet
  // sur un simple changement de port local). À retirer avant tout vrai
  // déploiement : élargit la vérification CSRF à n'importe quel tunnel ngrok.
  trustedOrigins: [
    'https://*.ngrok-free.app',
    'https://*.ngrok-free.dev',
    'https://*.ngrok.app',
    'https://*.ngrok.dev',
    'https://*.ngrok.io',
    'https://*.trycloudflare.com',
  ],
});

export type Session = typeof auth.$Infer.Session;
