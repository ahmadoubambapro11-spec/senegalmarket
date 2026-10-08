import type { ProductSort } from './queries';

/** Lit un paramètre de prix depuis l'URL ; `undefined` si absent ou invalide. */
export function parsePriceParam(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : undefined;
}

const VALID_SORTS: readonly ProductSort[] = ['recent', 'price_asc', 'price_desc', 'rating'];

export function parseSortParam(value: string | undefined): ProductSort | undefined {
  return VALID_SORTS.includes(value as ProductSort) ? (value as ProductSort) : undefined;
}
