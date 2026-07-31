import { describe, expect, it } from 'vitest';
import { MoneyError } from '../money';
import { computeOrderTotals, resolveDeliveryFee } from './index';

describe('computeOrderTotals', () => {
  it('additionne les lignes et ajoute la livraison', () => {
    const totals = computeOrderTotals(
      [
        { unitPriceXof: 12_000, qty: 2 },
        { unitPriceXof: 3_500, qty: 1 },
      ],
      2_000,
    );

    expect(totals.subtotalXof).toBe(27_500);
    expect(totals.deliveryFeeXof).toBe(2_000);
    expect(totals.totalXof).toBe(29_500);
  });

  it("prélève la commission sur les marchandises, pas sur la livraison", () => {
    const totals = computeOrderTotals([{ unitPriceXof: 100_000, qty: 1 }], 5_000);

    // 5 % de 100 000, et rien sur les 5 000 de livraison.
    expect(totals.commissionXof).toBe(5_000);
    expect(totals.sellerNetXof).toBe(100_000 - 5_000 + 5_000);
  });

  it('ne perd jamais un franc à l’arrondi', () => {
    // 3 333 × 5 % = 166,65 → arrondi à 167, le vendeur reçoit exactement le reste.
    const totals = computeOrderTotals([{ unitPriceXof: 3_333, qty: 1 }], 0);

    expect(totals.commissionXof).toBe(167);
    expect(totals.commissionXof + totals.sellerNetXof).toBe(totals.subtotalXof);
  });

  it('accepte un taux de commission personnalisé', () => {
    const totals = computeOrderTotals([{ unitPriceXof: 10_000, qty: 1 }], 0, {
      commissionRateBps: 250,
    });

    expect(totals.commissionXof).toBe(250);
  });

  it('accepte une livraison gratuite', () => {
    const totals = computeOrderTotals([{ unitPriceXof: 5_000, qty: 1 }], 0);

    expect(totals.totalXof).toBe(5_000);
  });

  // ── Les cas que l'ancienne application laissait passer ──

  it('refuse un prix négatif', () => {
    expect(() => computeOrderTotals([{ unitPriceXof: -1, qty: 1 }], 0)).toThrow(MoneyError);
  });

  it('refuse un prix décimal', () => {
    expect(() => computeOrderTotals([{ unitPriceXof: 1_500.5, qty: 1 }], 0)).toThrow(MoneyError);
  });

  it('refuse une quantité nulle ou négative', () => {
    expect(() => computeOrderTotals([{ unitPriceXof: 1_000, qty: 0 }], 0)).toThrow(MoneyError);
    expect(() => computeOrderTotals([{ unitPriceXof: 1_000, qty: -3 }], 0)).toThrow(MoneyError);
  });

  it('refuse une quantité décimale', () => {
    expect(() => computeOrderTotals([{ unitPriceXof: 1_000, qty: 1.5 }], 0)).toThrow(MoneyError);
  });

  it('refuse NaN et Infinity', () => {
    expect(() => computeOrderTotals([{ unitPriceXof: Number.NaN, qty: 1 }], 0)).toThrow(MoneyError);
    expect(() => computeOrderTotals([{ unitPriceXof: Number.POSITIVE_INFINITY, qty: 1 }], 0)).toThrow(
      MoneyError,
    );
  });

  it('refuse un panier vide', () => {
    expect(() => computeOrderTotals([], 1_000)).toThrow(MoneyError);
  });

  it('refuse des frais de livraison négatifs', () => {
    expect(() => computeOrderTotals([{ unitPriceXof: 1_000, qty: 1 }], -500)).toThrow(MoneyError);
  });

  it('refuse un sous-total aberrant obtenu par débordement', () => {
    expect(() => computeOrderTotals([{ unitPriceXof: 900_000_000, qty: 10 }], 0)).toThrow(MoneyError);
  });

  it('refuse un taux de commission hors bornes', () => {
    expect(() =>
      computeOrderTotals([{ unitPriceXof: 1_000, qty: 1 }], 0, { commissionRateBps: -1 }),
    ).toThrow(MoneyError);
    expect(() =>
      computeOrderTotals([{ unitPriceXof: 1_000, qty: 1 }], 0, { commissionRateBps: 10_001 }),
    ).toThrow(MoneyError);
  });
});

describe('resolveDeliveryFee', () => {
  const zones = [
    { zone: 'Dakar', priceXof: 1_000 },
    { zone: 'Thiès', priceXof: 2_500 },
  ];

  it('retrouve la zone déclarée par le vendeur', () => {
    expect(resolveDeliveryFee(zones, 'Thiès')).toEqual({ zone: 'Thiès', priceXof: 2_500 });
  });

  it('refuse une zone que le vendeur ne dessert pas', () => {
    // Le client ne peut pas inventer une zone à 0 FCFA.
    expect(() => resolveDeliveryFee(zones, 'Saint-Louis')).toThrow(MoneyError);
  });
});
