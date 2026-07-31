# Roadmap

Document vivant : il reflète l'état réel du chantier. L'analyse qui l'a motivé
est dans [`PLAN-REFONTE.md`](PLAN-REFONTE.md).

**Dernière mise à jour :** phase 1 livrée.

---

## Vue d'ensemble

| Phase | Objet | Durée | État |
|---|---|---|---|
| 0 | Colmater l'app existante | 2–3 j | ⏭️ **Abandonnée** — voir ci-dessous |
| 1 | Socle technique | 1–2 sem | ✅ **Livrée** |
| 2 | Catalogue public | 1–2 sem | 🔜 Suivante |
| 3 | Tunnel d'achat et paiement | 2–3 sem | ⬜ |
| 4 | Espaces vendeur et admin | 2–3 sem | ⬜ |
| 5 | Reversements et conformité | 1–2 sem | ⬜ |
| 6 | Finitions | 1 sem | ⬜ |

**Reste à faire : 7 à 11 semaines** à temps plein.

### Principe de séquencement

Le catalogue public passe **avant** le tunnel d'achat, alors que l'ordre
inverse paraît plus naturel. La raison : le référencement met plusieurs mois à
produire ses effets. C'est la seule partie du projet dont le calendrier dépend
de l'extérieur et qu'on ne rattrape pas en travaillant plus vite. Chaque
semaine sans fiches produit indexables est perdue définitivement.

---

## Phase 0 — Colmater l'existant · ⏭️ Abandonnée

L'audit avait identifié quatre failles exploitables en production sur
`shopall-378fa.web.app` et prévoyait 2 à 3 jours pour les fermer.

**Décision :** phase annulée. La base ne contient que des comptes de test,
aucune commande réelle. Il n'y a donc ni fuite de données personnelles à
contenir, ni migration à écrire. Consacrer trois jours à réparer du code
destiné à disparaître n'aurait rien apporté.

⚠️ Le site reste néanmoins en ligne avec ses règles Firestore ouvertes.
Tant que la phase 2 n'est pas déployée, mieux vaut soit le retirer, soit
accepter que n'importe qui puisse y écrire. Aucune donnée réelle n'est en jeu.

L'application est conservée dans [`legacy/`](../legacy) à titre de référence
fonctionnelle — c'est la meilleure spécification dont on dispose.

---

## Phase 1 — Socle technique · ✅ Livrée

**Objectif :** une base sur laquelle on peut construire sans dette.

- [x] Next.js 16 (App Router, RSC) + React 19 + TypeScript strict
- [x] PostgreSQL + Drizzle, schéma de 15 tables, migration versionnée
- [x] Better Auth — rôles côté serveur, `role` et `suspendedAt` en `input: false`
- [x] Gardes d'accès `requireUser` / `requireSeller` / `requireAdmin`
- [x] `src/lib/core/pricing` — calcul des montants, source unique de vérité
- [x] Vitest, 16 tests sur le module de prix
- [x] CI GitHub Actions : typecheck, tests, build, contrôle des migrations
- [x] Tailwind v4, identité visuelle reprise (Syne / Outfit, `#e8441a`)
- [x] Legacy déplacé dans `legacy/`

**Critère d'acceptation :** `npm run typecheck`, `npm test` et `npm run build`
passent. ✅

### Deux failles fermées par construction

| Faille de la v1 | Correction |
|---|---|
| Prix calculés dans le navigateur, écrits tels quels en base | Tous les montants passent par `core/pricing`, appelé côté serveur avec des prix relus en base |
| Rôle choisi par le client à l'inscription | `role` en `input: false` — Better Auth refuse toute écriture venant d'une requête client |

Deux autres le sont par le schéma : `order_item` fige un instantané du prix
et du libellé, et `review.order_item_id` est unique — un avis exige un achat,
et un seul par article.

### Reste ouvert

- Déploiement en production pas encore fait — à câbler en début de phase 2
- TypeScript figé en v6 : Next 16 ne supporte pas encore l'API du compilateur v7

---

## Phase 2 — Catalogue public · 🔜 Suivante

**Objectif :** rendre les produits visibles par Google. C'est le livrable qui
débloque l'acquisition organique.

- [ ] Base PostgreSQL provisionnée (Neon ou Supabase, région `eu-central`)
- [ ] Déploiement continu depuis `main` (Vercel ou Railway)
- [ ] Page d'accueil et pages catégorie
- [ ] Fiches produit en ISR, avec `generateMetadata` et Open Graph
- [ ] Données structurées `schema.org/Product` (prix, disponibilité, note)
- [ ] `sitemap.xml` et `robots.txt` générés
- [ ] Recherche plein texte PostgreSQL (`tsvector` + index GIN)
- [ ] Filtres catégorie / prix / note, exécutés en SQL
- [ ] Pipeline images : upload, redimensionnement, AVIF/WebP, CDN
- [ ] Jeu de données de démonstration (seed)

**Critère d'acceptation :** une fiche produit servie avec son contenu dans le
HTML initial, validée par le test de résultats enrichis de Google.

---

## Phase 3 — Tunnel d'achat et paiement · ⬜

**Objectif :** encaisser réellement, sans qu'un acheteur puisse influencer ce
qu'il paie.

- [ ] Panier persistant
- [ ] Zones de livraison résolues côté serveur (`resolveDeliveryFee`)
- [ ] Création de commande **transactionnelle** : décrément du stock et
      écriture de la commande dans la même transaction, ou rien
- [ ] Intégration PayDunya ou CinetPay
- [ ] Webhooks à signature vérifiée, traitement idempotent
- [ ] Suivi de commande (5 statuts) côté acheteur
- [ ] Notifications SMS et email sur changement de statut
- [ ] Avis liés à un `order_item` livré
- [ ] Tests Playwright de bout en bout sur le tunnel

**Critère d'acceptation :** un paiement en environnement de test aboutit à une
commande payée, stock décrémenté, sans double comptage si le webhook arrive
deux fois.

⚠️ Phase la plus risquée avec la 5 : c'est là que circule l'argent. Les tests
de bout en bout ne sont pas optionnels ici.

---

## Phase 4 — Espaces vendeur et admin · ⬜

- [ ] Tableau de bord vendeur, agrégats calculés en SQL
- [ ] CRUD produits, upload multi-photos, caractéristiques, zones de livraison
- [ ] Gestion des commandes reçues et des statuts
- [ ] Analytique vendeur (CA par catégorie, top produits, vues)
- [ ] Back-office admin : utilisateurs, produits, commandes
- [ ] Demande et validation du badge « Vendeur Vérifié »
- [ ] Suspension de compte
- [ ] File de modération des nouveaux produits
- [ ] Journal d'audit alimenté sur toute action privilégiée

**Critère d'acceptation :** aucune donnée sensible accessible sans passer par
`requireSeller` ou `requireAdmin`, et toute action privilégiée laisse une
trace dans `audit_log`.

---

## Phase 5 — Reversements et conformité · ⬜

**Objectif :** la partie la plus structurante juridiquement — vous encaissez
pour le compte de tiers.

- [ ] Alimentation de `sellerProfile.balanceXof` à la livraison
- [ ] Commission de plateforme prélevée et traçable
- [ ] Génération et exécution des payouts
- [ ] Remboursements et annulations, avec flux inverse tracé
- [ ] Export comptable
- [ ] CGV, politique de confidentialité et mentions légales rédigées
- [ ] Conformité loi 2008-12 / CDP : registre, droit d'accès et de suppression

**Critère d'acceptation :** pour tout vendeur, `balance = Σ ventes livrées −
Σ commissions − Σ payouts`, vérifié par un test.

---

## Phase 6 — Finitions · ⬜

- [ ] PWA réelle : manifest, service worker, catalogue consultable hors ligne
- [ ] Bilingue français / wolof
- [ ] Messagerie interne acheteur ↔ vendeur
- [ ] Budget de performance tenu sur mobile bas de gamme en 3G
- [ ] Domaine `senegalmarket.sn`
- [ ] Sentry et logs structurés

---

## Chemin critique

**La demande de compte marchand** (PayDunya ou CinetPay) conditionne la phase 3
et prend souvent plusieurs semaines à être validée. Elle doit être lancée
maintenant, pas au moment d'écrire l'intégration — c'est la seule dépendance
du projet qui ne dépend pas de la vitesse de développement.

| Dépendance externe | Bloque | À lancer |
|---|---|---|
| Compte marchand paiement | Phase 3 | **Immédiatement** |
| Base PostgreSQL | Phase 2 | Immédiatement |
| Domaine `senegalmarket.sn` | Phase 6 | Avant la phase 5 |
| Rédaction juridique des CGV | Phase 5 | Pendant la phase 4 |

---

## Décisions ouvertes

1. **Hébergement** — Vercel (spécialisé Next.js) ou Railway (app et base au
   même endroit). À trancher en début de phase 2.
2. **Prestataire de paiement** — PayDunya ou CinetPay, selon les taux négociés
   et le délai d'ouverture du compte.
3. **Modèle économique** — commission par transaction, abonnement vendeur, ou
   mixte. Conditionne le schéma des payouts en phase 5. Le code applique
   aujourd'hui une commission de 5 % paramétrable (`COMMISSION_RATE_BPS`).
4. **Wolof** — en v1 ou plus tard. Peu coûteux si l'internationalisation est
   prévue dès la phase 2, cher si ajouté après coup.
