import { createAuthClient } from 'better-auth/react';
import { inferAdditionalFields } from 'better-auth/client/plugins';
import type { auth } from './auth';

// Sans ce plugin, le client ignore les champs additionnels côté serveur
// (role, phone, locale, suspendedAt) : `session.user.role` ne type-check pas.
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});
