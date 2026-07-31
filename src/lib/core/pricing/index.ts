import { assertQuantity, assertXof, MoneyError } from '../money';

/**
 * SOURCE UNIQUE DE VÉRITÉ DES MONTANTS.
 *
 * Ce module est pur : aucune base de données, aucun accès réseau, aucun DOM.
 * Il est appelé exclusivement côté serveur, avec des prix relus en base —
 * jamais avec les prix transmis par le navigateur.
 *
 * L'ancienne application calculait ses totaux dans le navigateur et écrivait
 * le résultat directement en base : n'importe quel acheteur pouvait commander
 * à un prix qu'il choisissait lui-même. C'est cette classe de faille que ce
 * module existe pour rendre impossible.
 */

/** Commission de la plateforme, en points de base (500 = 5,00 %). */
export const DEFAULT_COMMISSION_RATE_BPS = 500;

const BPS_DIVISOR = 10_000;

export interface CartLine {
  /** Prix unitaire relu en base, jamais fourni par le client. */
  unitPriceXof: number;
  qty: number;
}

export interface OrderTotals {
  subtotalXof: number;
  deliveryFeeXof: number;
  totalXof: number;
  /** Part de la plateforme, calculée sur les marchandises uniquement. */
  commissionXof: number;
  /** Ce qui revient au vendeur : marchandises − commission + livraison. */
  sellerNetXof: number;
}

export interface PricingOptions {
  commissionRateBps?: number;
}

function assertRateBps(rate: number): number {
  if (!Number.isInteger(rate) || rate < 0 || rate > BPS_DIVISOR) {
    throw new MoneyError(`Taux de commission invalide : ${String(rate)} points de base.`);
  }
  return rate;
}

/**
 * Calcule les totaux d'une commande.
 *
 * La commission porte sur les marchandises seules : les frais de livraison
 * couvrent un coût réel supporté par le vendeur ou le livreur, la plateforme
 * n'a pas à en prélever une part.
 */
export function computeOrderTotals(
  lines: readonly CartLine[],
  deliveryFeeXof: number,
  options: PricingOptions = {},
): OrderTotals {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new MoneyError('Commande vide : au moins un article est requis.');
  }

  const rateBps = assertRateBps(options.commissionRateBps ?? DEFAULT_COMMISSION_RATE_BPS);
  assertXof(deliveryFeeXof, 'Frais de livraison');

  let subtotalXof = 0;
  for (const [index, line] of lines.entries()) {
    const label = `Article ${index + 1}`;
    assertXof(line.unitPriceXof, `${label} : prix unitaire`);
    assertQuantity(line.qty, label);
    subtotalXof += line.unitPriceXof * line.qty;
  }

  assertXof(subtotalXof, 'Sous-total');

  const totalXof = subtotalXof + deliveryFeeXof;
  assertXof(totalXof, 'Total');

  // Arrondi au franc le plus proche, puis le net vendeur est déduit par
  // soustraction : commission + net vaut toujours exactement le sous-total,
  // sans centime perdu à l'arrondi.
  const commissionXof = Math.round((subtotalXof * rateBps) / BPS_DIVISOR);
  const sellerNetXof = subtotalXof - commissionXof + deliveryFeeXof;

  return { subtotalXof, deliveryFeeXof, totalXof, commissionXof, sellerNetXof };
}

/** Frais de livraison d'une zone, ou erreur si la zone n'appartient pas au vendeur. */
export function resolveDeliveryFee(
  zones: readonly { zone: string; priceXof: number }[],
  requestedZone: string,
): { zone: string; priceXof: number } {
  const match = zones.find((z) => z.zone === requestedZone);
  if (!match) {
    throw new MoneyError(`Zone de livraison inconnue pour ce vendeur : « ${requestedZone} ».`);
  }
  assertXof(match.priceXof, `Zone « ${match.zone} »`);
  return match;
}
