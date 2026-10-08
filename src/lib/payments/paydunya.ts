import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Client HTTP minimal pour l'API PayDunya (checkout-invoice).
 * Référence : https://developers.paydunya.com/doc/EN/http_json
 *
 * Le mode sandbox/live se déduit du préfixe de la clé privée (`test_`/`live_`)
 * plutôt que d'une variable d'environnement séparée : une seule source de
 * vérité, pas de risque de désynchronisation entre les deux.
 */

interface PaydunyaConfig {
  masterKey: string;
  privateKey: string;
  token: string;
  mode: 'test' | 'live';
}

function getConfig(): PaydunyaConfig {
  const masterKey = process.env.PAYDUNYA_MASTER_KEY;
  const privateKey = process.env.PAYDUNYA_PRIVATE_KEY;
  const token = process.env.PAYDUNYA_TOKEN;

  if (!masterKey || !privateKey || !token) {
    throw new Error('Clés PayDunya absentes (PAYDUNYA_MASTER_KEY / PRIVATE_KEY / TOKEN).');
  }

  return { masterKey, privateKey, token, mode: privateKey.startsWith('test_') ? 'test' : 'live' };
}

function baseUrl(mode: 'test' | 'live'): string {
  return mode === 'test'
    ? 'https://app.paydunya.com/sandbox-api/v1'
    : 'https://app.paydunya.com/api/v1';
}

function headers(config: PaydunyaConfig): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'PAYDUNYA-MASTER-KEY': config.masterKey,
    'PAYDUNYA-PRIVATE-KEY': config.privateKey,
    'PAYDUNYA-TOKEN': config.token,
  };
}

export interface CreateInvoiceInput {
  amountXof: number;
  description: string;
  orderReference: string;
  returnUrl: string;
  cancelUrl: string;
  callbackUrl: string;
}

export interface CreateInvoiceResult {
  token: string;
  checkoutUrl: string;
}

export async function createInvoice(input: CreateInvoiceInput): Promise<CreateInvoiceResult> {
  const config = getConfig();

  const response = await fetch(`${baseUrl(config.mode)}/checkout-invoice/create`, {
    method: 'POST',
    headers: headers(config),
    body: JSON.stringify({
      invoice: {
        total_amount: input.amountXof,
        description: input.description,
      },
      store: { name: 'Senegal Market' },
      actions: {
        return_url: input.returnUrl,
        cancel_url: input.cancelUrl,
        callback_url: input.callbackUrl,
      },
      custom_data: { order_reference: input.orderReference },
    }),
  });

  const data = (await response.json()) as {
    response_code?: string;
    response_text?: string;
    token?: string;
  };

  if (data.response_code !== '00' || !data.token || !data.response_text) {
    throw new Error(data.response_text ?? 'Échec de création de la facture PayDunya.');
  }

  return { token: data.token, checkoutUrl: data.response_text };
}

export interface ConfirmInvoiceResult {
  status: string;
  totalAmountXof: number;
}

/**
 * Interroge PayDunya pour l'état réel d'une facture. Appelé systématiquement
 * après réception d'un webhook : le hash IPN authentifie l'expéditeur, pas
 * le contenu du corps (voir `verifyIpnHash`), donc le montant et le statut
 * ne sont jamais lus depuis le webhook lui-même.
 */
export async function confirmInvoice(token: string): Promise<ConfirmInvoiceResult> {
  const config = getConfig();

  const response = await fetch(`${baseUrl(config.mode)}/checkout-invoice/confirm/${token}`, {
    headers: headers(config),
  });

  const data = (await response.json()) as {
    status?: string;
    invoice?: { total_amount?: number };
  };

  return { status: data.status ?? 'unknown', totalAmountXof: data.invoice?.total_amount ?? 0 };
}

/**
 * Le hash IPN de PayDunya est SHA-512(clé maître) — une valeur CONSTANTE,
 * pas une signature du corps de la requête. Elle prouve que l'appelant
 * connaît la clé maître, mais pas que le montant/statut transmis est
 * authentique : d'où l'appel systématique à `confirmInvoice` ensuite.
 */
export function verifyIpnHash(receivedHash: string): boolean {
  const config = getConfig();
  const expected = createHash('sha512').update(config.masterKey).digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(receivedHash, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;

  return timingSafeEqual(expectedBuf, receivedBuf);
}
