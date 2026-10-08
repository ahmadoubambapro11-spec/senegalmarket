'use client';

/** Formulaire GET, sans JS : le tri vit dans l'URL, la page reste indexable et partageable. */
export function SortSelect({
  sort,
  hiddenFields,
  defaultLabel = 'Nouveautés',
}: {
  sort?: string;
  hiddenFields?: Record<string, string | undefined>;
  /** Libellé de l'option par défaut : « Nouveautés » (catégorie) ou « Pertinence » (recherche). */
  defaultLabel?: string;
}) {
  const options = [
    { value: 'recent', label: defaultLabel },
    { value: 'price_asc', label: 'Prix croissant' },
    { value: 'price_desc', label: 'Prix décroissant' },
    { value: 'rating', label: 'Mieux notés' },
  ];

  return (
    <form method="get" className="flex items-center gap-2 text-sm">
      {hiddenFields &&
        Object.entries(hiddenFields).map(
          ([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />,
        )}
      <label htmlFor="tri" className="text-muted">
        Trier par
      </label>
      <select
        id="tri"
        name="tri"
        defaultValue={sort ?? 'recent'}
        onChange={(e) => e.currentTarget.form?.submit()}
        className="rounded-md border border-border bg-surface px-3 py-1.5"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="rounded-md border border-border px-3 py-1.5 hover:border-accent">
          Appliquer
        </button>
      </noscript>
    </form>
  );
}
