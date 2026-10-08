/**
 * Formulaire GET simple (sans JS côté client) : les filtres vivent dans
 * l'URL, ce qui garde les pages catégorie indexables et partageables.
 */
export function PriceFilterForm({
  minPriceXof,
  maxPriceXof,
  sort,
}: {
  minPriceXof?: string;
  maxPriceXof?: string;
  sort?: string;
}) {
  return (
    <form className="flex flex-wrap items-end gap-3 text-sm" method="get">
      {sort && <input type="hidden" name="tri" value={sort} />}
      <label className="grid gap-1">
        <span className="text-muted">Prix min (FCFA)</span>
        <input
          type="number"
          name="prix_min"
          min={0}
          defaultValue={minPriceXof}
          className="w-32 rounded-md border border-border bg-surface px-3 py-1.5"
        />
      </label>
      <label className="grid gap-1">
        <span className="text-muted">Prix max (FCFA)</span>
        <input
          type="number"
          name="prix_max"
          min={0}
          defaultValue={maxPriceXof}
          className="w-32 rounded-md border border-border bg-surface px-3 py-1.5"
        />
      </label>
      <button
        type="submit"
        className="rounded-md bg-accent px-4 py-1.5 font-medium text-white transition hover:opacity-90"
      >
        Filtrer
      </button>
    </form>
  );
}
