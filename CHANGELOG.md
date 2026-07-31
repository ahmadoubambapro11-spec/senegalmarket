# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

---

## [2.0.0] — Non publié

Réécriture complète. La version 1 était une application d'un seul fichier
de 101 Ko (HTML, CSS et JS confondus) adossée à Firebase. Elle est conservée
dans [`legacy/`](legacy) à titre de référence fonctionnelle.

### Sécurité

Quatre failles de la v1 étaient exploitables depuis la console d'un
navigateur par n'importe quel compte inscrit. Elles ne sont pas corrigées au
cas par cas : la nouvelle architecture les rend structurellement impossibles.

- **Élévation de privilège vers admin** — le rôle était écrit par le client à
  l'inscription et les règles Firestore laissaient l'utilisateur réécrire son
  propre document. `role` et `suspendedAt` sont désormais `input: false` dans
  Better Auth : aucune requête client ne peut les définir.
- **Prix décidés par l'acheteur** — les totaux étaient calculés dans le
  navigateur puis écrits tels quels en base. Tout passe maintenant par
  `src/lib/core/pricing`, appelé côté serveur avec des prix relus en base.
- **Avis falsifiables** — n'importe quel compte pouvait noter n'importe quel
  produit. `review.order_item_id` porte une contrainte d'unicité : un avis
  exige un achat, et un seul par article acheté.
- **XSS stocké** — 39 injections `innerHTML` sans échappement, exécutées dans
  la session de l'administrateur. React échappe par défaut.

### Ajouté

- Next.js 16 (App Router, React Server Components) + React 19 + TypeScript strict
- PostgreSQL avec Drizzle ORM — schéma de 15 tables, migrations versionnées
- Better Auth avec rôles gérés côté serveur
- Gardes d'accès `requireUser` / `requireSeller` / `requireAdmin`
- `src/lib/core/pricing` — source unique de vérité des montants, 16 tests
- `src/lib/core/money.ts` — garde-fous sur les entiers FCFA
- Tailwind CSS v4, identité visuelle de la v1 reprise (Syne / Outfit, `#e8441a`)
- CI GitHub Actions : typecheck, tests, build, et contrôle qu'aucun changement
  de schéma n'est commité sans sa migration
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — avancement et livrables par phase
- [`docs/PLAN-REFONTE.md`](docs/PLAN-REFONTE.md) — audit de la v1 et choix d'architecture

### Modifié

- Les montants sont des **entiers en FCFA**. Aucun flottant ne touche l'argent.
- `order_item` fige un instantané du nom et du prix : une commande passée ne
  change plus si le vendeur modifie son tarif.
- Le catalogue sera rendu côté serveur, donc indexable. La v1 affichait tout
  par JavaScript : Google n'indexait aucun produit.

### Déplacé

- `index.html`, `public/index.html` et `firebase.json` → `legacy/`, pour
  libérer la racine et le dossier `public/` utilisés par Next.js.

### Notes techniques

- TypeScript est figé en v6 : Next 16 ne supporte pas encore l'API du
  compilateur v7. À revoir quand ce sera le cas.
- Les paiements restent à intégrer (phase 3). Aucun encaissement réel n'est
  possible en l'état — comme dans la v1, où ils étaient simulés.

---

## [1.0.0]

Version initiale — application d'un seul fichier, Firebase Auth / Firestore /
Storage / Hosting. Espaces public, acheteur, vendeur et administrateur.
Paiements simulés.
