/**
 * Client HTTP pour l'API Orange SMS Pro.
 *
 * Contrat exact **non encore vérifié** contre un compte réel — contrairement
 * à PayDunya, testé contre le sandbox — donc les endpoints ci-dessous
 * suivent le pattern générique Orange Developer (OAuth2 client_credentials
 * + SMS Messaging API), à confirmer une fois les identifiants réels obtenus
 * et remplacés au besoin via `ORANGE_SMS_API_BASE_URL`. Voir docs/ROADMAP.md.
 *
 * Mode dry-run automatique tant que `ORANGE_SMS_CLIENT_ID`/
 * `ORANGE_SMS_CLIENT_SECRET` sont absents des variables d'environnement :
 * aucun appel réseau, le message est loggé et le résultat simulé en succès —
 * permet de vérifier toute la mécanique (réservation idempotente, gabarits,
 * historique) sans compte Orange.
 */

interface OrangeSmsConfig {
  clientId: string;
  clientSecret: string;
  senderId: string;
  apiBaseUrl: string;
}

function getConfig(): OrangeSmsConfig | null {
  const clientId = process.env.ORANGE_SMS_CLIENT_ID;
  const clientSecret = process.env.ORANGE_SMS_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  return {
    clientId,
    clientSecret,
    senderId: process.env.ORANGE_SMS_SENDER_ID || 'SENMARKET',
    apiBaseUrl: process.env.ORANGE_SMS_API_BASE_URL || 'https://api.orange.com',
  };
}

export interface SendSmsResult {
  ok: boolean;
  providerMessageId: string | null;
  errorMessage: string | null;
  dryRun: boolean;
}

// Cache en mémoire du process — best-effort seulement (ne survit pas au
// redémarrage ni au multi-instance), le token étant bon marché à redemander.
let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(config: OrangeSmsConfig): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const credentials = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');
  const response = await fetch(`${config.apiBaseUrl}/oauth/v3/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!response.ok || !data.access_token) {
    throw new Error(`Authentification Orange échouée (HTTP ${response.status}).`);
  }

  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 - 60_000,
  };
  return cachedToken.value;
}

/**
 * Les numéros sénégalais sont stockés au format local dans la base (ex:
 * `771234567`, parfois déjà `+221771234567` selon la source du formulaire) —
 * Orange attend le format international. Un format déjà inattendu (ni 9
 * chiffres locaux, ni préfixé 221) est renvoyé tel quel : l'appel échouera
 * proprement côté Orange plutôt que d'inventer un numéro.
 */
export function normalizeSenegalPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/[^0-9]/g, '');
  if (digits.startsWith('221')) return digits;
  if (digits.length === 9) return `221${digits}`;
  return digits;
}

export async function sendSms(phone: string, message: string): Promise<SendSmsResult> {
  const normalizedPhone = normalizeSenegalPhone(phone);
  const config = getConfig();

  if (!config) {
    console.log(`[SMS dry-run] à +${normalizedPhone} : ${message}`);
    return { ok: true, providerMessageId: `dry-run-${Date.now()}`, errorMessage: null, dryRun: true };
  }

  try {
    const token = await getAccessToken(config);
    const response = await fetch(
      `${config.apiBaseUrl}/smsmessaging/v1/outbound/tel:${config.senderId}/requests`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outboundSMSMessageRequest: {
            address: [`tel:+${normalizedPhone}`],
            senderAddress: `tel:${config.senderId}`,
            outboundSMSTextMessage: { message },
          },
        }),
      },
    );

    const data = (await response.json().catch(() => ({}))) as {
      outboundSMSMessageRequest?: { resourceReference?: { resourceURL?: string } };
    };

    if (!response.ok) {
      return {
        ok: false,
        providerMessageId: null,
        errorMessage: `Orange a répondu HTTP ${response.status}.`,
        dryRun: false,
      };
    }

    return {
      ok: true,
      providerMessageId: data.outboundSMSMessageRequest?.resourceReference?.resourceURL ?? null,
      errorMessage: null,
      dryRun: false,
    };
  } catch (error) {
    return {
      ok: false,
      providerMessageId: null,
      errorMessage: error instanceof Error ? error.message : 'Erreur inconnue.',
      dryRun: false,
    };
  }
}
