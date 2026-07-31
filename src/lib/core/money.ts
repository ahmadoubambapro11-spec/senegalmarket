/**
 * Le franc CFA n'a pas de subdivision en usage courant.
 * Toutes les sommes sont donc des entiers, et jamais des flottants :
 * un `0.1 + 0.2` sur de l'argent est un bug qui ne se voit qu'en comptabilité.
 */

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

/** Plafond de sécurité : au-delà, on est face à une saisie aberrante ou à une attaque. */
export const MAX_XOF = 1_000_000_000;

export function assertXof(value: number, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new MoneyError(`${label} : montant invalide (${String(value)}).`);
  }
  if (!Number.isInteger(value)) {
    throw new MoneyError(`${label} : le montant doit être un entier en FCFA (reçu ${value}).`);
  }
  if (value < 0) {
    throw new MoneyError(`${label} : le montant ne peut pas être négatif (reçu ${value}).`);
  }
  if (value > MAX_XOF) {
    throw new MoneyError(`${label} : montant hors limite (reçu ${value}, max ${MAX_XOF}).`);
  }
  return value;
}

export function assertQuantity(value: number, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new MoneyError(`${label} : la quantité doit être un entier (reçu ${String(value)}).`);
  }
  if (value < 1) {
    throw new MoneyError(`${label} : la quantité doit être au moins 1 (reçu ${value}).`);
  }
  if (value > 10_000) {
    throw new MoneyError(`${label} : quantité hors limite (reçu ${value}).`);
  }
  return value;
}

/** Affichage : « 12 500 FCFA ». */
export function formatXof(value: number): string {
  return `${value.toLocaleString('fr-FR')} FCFA`;
}
