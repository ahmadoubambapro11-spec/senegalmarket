# Roadmap

Document vivant : il reflète l'état réel du chantier. L'analyse qui l'a motivé
est dans [`PLAN-REFONTE.md`](PLAN-REFONTE.md).

**Dernière mise à jour :** phase 2 quasi terminée (déploiement et pipeline
images restants) ; phase 3 bien avancée (paiement PayDunya intégré et
vérifié, avis clients livrés, suite e2e Playwright livrée, **notifications
SMS Orange en mode dry-run en attendant le compte réel**) ; phase 4
très avancée, démarrée en avance sur l'ordre prévu — espace vendeur complet
et back-office admin (utilisateurs, validation vérification, suspension,
produits, commandes, statistiques, journal d'audit, **file de modération des
nouveaux produits**) livrés et testés de bout en bout. **Vendeurs
particuliers** ajoutés hors séquencement initial (différenciation
boutique/particulier + premier flux self-service « devenir vendeur »).

---

## Vue d'ensemble

| Phase | Objet | Durée | État |
|---|---|---|---|
| 0 | Colmater l'app existante | 2–3 j | ⏭️ **Abandonnée** — voir ci-dessous |
| 1 | Socle technique | 1–2 sem | ✅ **Livrée** |
| 2 | Catalogue public | 1–2 sem | 🚧 En cours |
| 3 | Tunnel d'achat et paiement | 2–3 sem | 🚧 En cours |
| 4 | Espaces vendeur et admin | 2–3 sem | 🚧 En cours |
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

## Phase 2 — Catalogue public · 🚧 En cours

**Objectif :** rendre les produits visibles par Google. C'est le livrable qui
débloque l'acquisition organique.

- [ ] Base PostgreSQL provisionnée en production (Neon ou Supabase, région
      `eu-central`) — en local, instance dédiée sur le port 5433 (voir mémoire
      de session / `.pgdata/`)
- [ ] Déploiement continu depuis `main` (Vercel ou Railway) — décision
      reportée, pas encore tranchée
- [x] Page d'accueil et pages catégorie
- [x] Fiches produit en ISR, avec `generateMetadata` et Open Graph
- [x] Données structurées `schema.org/Product` (prix, disponibilité, note
      moyenne dès qu'un produit a des avis)
- [x] `sitemap.xml` et `robots.txt` générés
- [x] Recherche plein texte PostgreSQL (`tsvector` + index GIN)
- [x] Filtres catégorie / prix, tri prix croissant/décroissant/mieux notés,
      exécutés en SQL (le tri par note se fait en JS après coup — voir
      `catalog/queries.ts`, la note moyenne vient d'une requête séparée)
- [ ] Pipeline images : upload, redimensionnement, AVIF/WebP, CDN — reporté à
      la phase 4 (l'upload vendeur, seul cas d'usage, y est déjà prévu).
      Images de démonstration servies depuis picsum.photos en attendant.
- [x] Jeu de données de démonstration (seed) — `npm run db:seed`

**Critère d'acceptation :** une fiche produit servie avec son contenu dans le
HTML initial, validée par le test de résultats enrichis de Google. *(Rendu
serveur et JSON-LD en place ; validation Google effective à faire une fois
déployé publiquement.)*

### Espace acheteur — au-delà du périmètre initial de la phase 2

Ajouté suite à une revue explicite de l'espace acheteur (fiche produit,
navigation), au-delà de ce que la phase 2 prévoyait à l'origine :

- Fiche produit : zones de livraison du vendeur, avis clients, section
  contact vendeur (WhatsApp/téléphone, affichés seulement si renseignés)
- Politique de retour par produit (`product.return_policy`, facultatif) —
  affichée sur la fiche publique ; vide, une mention générique renvoie vers
  le workflow de remboursement existant plutôt que de laisser un silence sur
  le sujet
- Prix négociable : bouton « Négocier sur WhatsApp » **en plus** du bouton
  d'achat direct (pas à la place) — vérifié que les deux options coexistent
- Cartes produit (grille) : note moyenne, délai de livraison indicatif (zone
  la moins chère du vendeur — les délais sont du texte libre par zone, donc
  pas de « délai le plus rapide » calculable numériquement), badge Vérifié
- `sellerProfile.whatsapp` et `user.phone` renseignés dans le seed pour les
  3 vendeurs de démo, sinon la section contact ne s'affiche jamais

---

## Phase 3 — Tunnel d'achat et paiement · 🚧 En cours

**Objectif :** encaisser réellement, sans qu'un acheteur puisse influencer ce
qu'il paie.

- [x] Panier persistant — cookie contenant uniquement des identifiants produit
      et des quantités, jamais de prix (`src/lib/cart/`)
- [x] Zones de livraison résolues côté serveur (`resolveDeliveryFee`)
- [x] Création de commande **transactionnelle** : décrément du stock et
      écriture de la commande dans la même transaction, ou rien
      (`src/lib/orders/create-order.ts`, vérifié : rejet atomique si stock
      insuffisant ou zone de livraison invalide)
- [x] Intégration PayDunya — clés sandbox validées (`src/lib/payments/paydunya.ts`) :
      création de facture (`checkout-invoice/create`) et confirmation
      (`checkout-invoice/confirm/:token`), testées en direct contre l'API
      sandbox. Mode test/live déduit du préfixe de la clé privée.
- [x] Webhooks à signature vérifiée, traitement idempotent
      (`src/app/api/webhooks/paydunya/route.ts`) — secret partagé en
      paramètre d'URL, puis hash SHA-512 de la clé maître, **puis
      reconfirmation systématique via l'API** (le hash IPN authentifie
      l'expéditeur mais pas le contenu du corps — voir commentaire dans le
      code). Vérifié : secret invalide → 401, hash invalide → 401, hash
      valide mais facture réellement impayée → la commande ne change pas de
      statut, rejeu après succès → idempotent.
- [x] Suivi de commande (5 statuts) côté acheteur — `/commandes` et
      `/commandes/[reference]`, bouton « Payer » tant que le paiement est
      `initie`
- [x] Notifications SMS (Orange SMS Pro) sur 3 étapes de commande —
      confirmée, expédiée, livrée. `sms_notification` (table de suivi) garantit
      au plus un SMS par (commande, étape) via une contrainte unique — la
      ligne est réservée par `INSERT ... ON CONFLICT DO NOTHING` *avant*
      l'appel à Orange, donc deux déclenchements concurrents du même
      changement de statut (webhook PayDunya rejoué, par ex.) ne peuvent
      jamais produire de doublon. Envoi toujours après le commit et jamais
      attendu (`void`) : ne ralentit ni ne fait échouer le webhook PayDunya
      ni l'action de statut vendeur. Pas de retry automatique — bandeau
      admin (`/admin/notifications-sms`) sur les échecs et sur les lignes
      restées `en_attente` plus de 10 min (signe que l'appel Orange n'a
      jamais abouti), avec renvoi manuel qui met à jour la ligne existante.
      **Mode dry-run automatique** tant que `ORANGE_SMS_CLIENT_ID`/
      `ORANGE_SMS_CLIENT_SECRET` sont absents (compte Orange pas encore créé)
      — aucun appel réseau, résultat simulé en succès, permet de vérifier
      toute la mécanique sans compte réel. Contrat exact de l'API Orange
      **non vérifié** (à la différence de PayDunya, testé contre le sandbox
      réel) : endpoints par défaut alignés sur le pattern générique Orange
      Developer (OAuth2 + SMS Messaging API), à confirmer une fois les
      identifiants obtenus — y compris si le DLR (accusé de livraison)
      existe pour ce produit ; le webhook `/api/sms/dlr` n'est pas construit
      tant que ce n'est pas confirmé. Vérifié de bout en bout en HTTP réel :
      envoi sur 3 statuts, idempotence sur rejeu du même statut, bandeau +
      page admin, renvoi manuel qui met à jour la ligne (pas de doublon).
      Notification email non construite (décision de prestataire reportée).
- [x] Avis liés à un `order_item` livré (1-5 étoiles + commentaire,
      `/commandes/[reference]`) — vérifié de bout en bout : formulaire visible
      sur une commande livrée, soumission réelle, avis affiché sur la fiche
      produit publique avec note moyenne recalculée, deuxième soumission
      bloquée (contrainte unique sur `order_item_id` + vérification applicative)
- [x] Tests Playwright de bout en bout — `e2e/`, `npm run test:e2e` :
      authentification et garde d'accès par rôle, achat (jusqu'à la
      redirection réelle vers le paiement PayDunya sandbox), modération
      produit (soumission/invisibilité/approbation/rejet/resoumission).
      Tourne contre l'app et la base seedée réelles, pas de mocks. Branchée
      en CI (job `e2e` dans `ci.yml`, Postgres en service container) — le
      parcours achat appelle la vraie API sandbox PayDunya, donc nécessite
      les secrets `PAYDUNYA_MASTER_KEY`/`PAYDUNYA_PRIVATE_KEY`/
      `PAYDUNYA_TOKEN` sur le repo GitHub (à ajouter manuellement, pas
      d'accès `gh`/token depuis cet environnement). Localement : serveur dev
      lancé, base migrée et seedée, puis `npm run test:e2e`.

### Notes techniques (phase 3)

- Pages `/connexion` et `/inscription` ajoutées : la phase 1 avait câblé
  Better Auth côté serveur mais aucune UI n'existait pour se connecter.
  Prérequis découvert en cours de route, pas planifié à l'origine.
- Une commande = un vendeur (`order.sellerId` est singulier). Un panier
  multi-vendeur produit donc plusieurs commandes indépendantes au moment du
  paiement, chacune atomique. Un checkout à un seul vendeur redirige
  directement vers `/paiement/[reference]` ; plusieurs vendeurs atterrissent
  sur `/commandes` avec un bouton « Payer » par commande.
- Une seule facture PayDunya est créée par commande (pas par visite de
  `/paiement/[reference]`) : l'URL de paiement est mise en cache dans
  `payment.rawPayload` et réutilisée tant que le paiement n'a pas abouti.
- `PAYDUNYA_WEBHOOK_SECRET` n'est pas fourni par PayDunya : c'est un secret
  généré localement (`openssl rand -hex 24`), ajouté en paramètre de l'URL de
  callback comme défense supplémentaire avant même la vérification du hash.

**Critère d'acceptation :** un paiement en environnement de test aboutit à une
commande payée, stock décrémenté, sans double comptage si le webhook arrive
deux fois.

⚠️ Phase la plus risquée avec la 5 : c'est là que circule l'argent. Les tests
de bout en bout ne sont pas optionnels ici.

---

## Phase 4 — Espaces vendeur et admin · 🚧 En cours (gestion fine des vendeurs restante)

- [x] Tableau de bord vendeur, agrégats calculés en SQL (`/vendeur`)
- [x] CRUD produits, upload multi-photos, caractéristiques, zones de livraison
      (`/vendeur/produits`) — testé de bout en bout en HTTP réel (création
      avec upload, modification, suppression avec nettoyage des fichiers)
- [x] Gestion des commandes reçues et des statuts (`/vendeur/commandes`) —
      statut mis à jour via server action + `revalidatePath` (pas de
      push/WebSocket ; suffisant tant qu'aucune autre fonctionnalité du site
      n'est temps réel)
- [x] Analytique vendeur (`/vendeur/analytiques`) — trois sections
      distinctes : top produits par **nombre de commandes** (pas par CA ni
      par vues — métrique dédiée, vérifiée avec des données où elle diverge
      du tri par CA/vues), CA par catégorie, vues par produit
- [x] Note moyenne et nombre d'avis sur le tableau de bord vendeur
- [x] Demande du badge « Vendeur Vérifié » (côté vendeur) — bouton sur
      `/vendeur`, bandeau d'invitation tant que non demandé, message « en
      cours d'examen » une fois la demande envoyée. Le badge s'affiche sur
      la fiche produit publique quand le vendeur est vérifié.
- [x] Validation du badge « Vendeur Vérifié » (côté admin) —
      `/admin/utilisateurs?filtre=en_attente`, bouton « Valider la
      vérification ». Vérifié de bout en bout : une demande apparaît dans le
      filtre, la validation la fait disparaître, le badge est ensuite visible
      publiquement sur les fiches produit du vendeur (déjà branché en phase 2)
- [x] Back-office admin (`/admin`) : vue globale (acheteurs, vendeurs,
      produits, commandes, CA, demandes en attente), utilisateurs (filtres
      tous/acheteurs/vendeurs/en attente), produits (vue globale +
      suppression), commandes (lecture seule), statistiques (répartition par
      rôle, produits par catégorie, CA global)
- [x] Suspension de compte (`user.suspendedAt`, déjà vérifié par
      `requireUser` depuis la phase 1 — seule l'action admin manquait) —
      protégée : un admin ne peut ni se suspendre lui-même ni suspendre un
      autre admin (double garde : UI qui masque le bouton + vérification
      serveur dans l'action)
- [x] File de modération des nouveaux produits — un vendeur ne peut plus
      publier directement : `créer`/`soumettre` amène le produit en
      `en_attente_moderation`, invisible du catalogue public jusqu'à
      approbation admin (`/admin/moderation`, bannière sur `/admin`).
      Rejet avec motif obligatoire (`product.moderation_note`), visible par
      le vendeur sur sa fiche, avec resoumission possible. Édition de contenu
      et transition de statut sont deux actions strictement séparées : modifier
      une fiche ne republie jamais une fiche en douce. Archivage
      (« retirer de la vente ») et republication (repasse par la modération,
      pas de retour direct à `publié`, au cas où le contenu ait changé pendant
      l'archivage) couverts. Vérifié de bout en bout en HTTP réel : soumission,
      invisibilité pré-approbation, apparition dans la file admin, approbation
      → visible au catalogue, rejet → motif affiché côté vendeur → resoumission
      → retour en file, archivage → retrait du catalogue → republication →
      retour en file de modération.
- [x] Journal d'audit alimenté sur toute action privilégiée admin
      (`seller.verify`, `user.suspend`, `user.unsuspend`, `product.delete`) —
      vérifié en base après chaque action de test : acteur, action, cible et
      horodatage corrects
- [x] Gestion des catégories (`/admin/categories`) — créer/renommer/
      réordonner/supprimer, contrainte FK en base (`product.category` →
      `category.slug`, `ON DELETE RESTRICT`) : suppression bloquée avec
      message clair si des produits l'utilisent encore, garde-fou vérifié en
      conditions réelles (pas juste applicatif)
- [x] Export CSV commandes/utilisateurs (`/admin/export/*`)
- [x] Rate limiting sur la recherche (30/min/IP) et le dépôt d'avis
      (5/heure/compte) — compteur en base (`rate_limit_hit`, fenêtres fixes),
      pas en mémoire : reste correct quel que soit le nombre d'instances du
      serveur. Vérifié : 5 requêtes bloquées sur 35 envoyées en rafale.
- [x] Libération du stock des commandes bloquées — le stock est décrémenté à
      la création de la commande, pas à la confirmation du paiement ; un
      acheteur qui abandonne son paiement le bloquait donc indéfiniment.
      `releaseExpiredOrders()` restocke, annule la commande et journalise
      toute commande `en_attente` dont le paiement est resté `initie` plus de
      60 minutes. Sans infrastructure de tâches planifiées, appelée en lazy à
      chaque affichage d'une page listant/détaillant des commandes plutôt
      qu'en cron. Vérifié en base : décrément à la commande, restauration et
      annulation après expiration simulée.
- [x] Vendeurs particuliers (façon Vinted) — `sellerProfile.sellerType`
      (`professionnel`/`particulier`), réutilise tout le pipeline vendeur
      existant. A nécessité de combler un manque plus large en construisant
      au passage le **premier flux self-service pour devenir vendeur**
      (`/vendre`) : jusque-là aucune action ne créait de `sellerProfile` en
      dehors du seed. Badge « Vendeur Vérifié » restreint aux professionnels
      (UI + garde serveur). Catalogue dédié `/occasion`, badge « Particulier »
      sur les fiches et cartes produit. Vérifié de bout en bout en HTTP réel.

### Notes techniques (espace vendeur)

- `product.priceNegotiable` (booléen) et `product.description` (désormais
  `NOT NULL`) ajoutés au schéma — migration `drizzle/0002_odd_puck.sql`.
- Upload d'images : **stockage local temporaire** (`public/uploads/products/`,
  gitignored) — à remplacer par un service de stockage (Vercel Blob,
  Cloudinary…) avant tout déploiement réel, le système de fichiers n'étant
  pas persistant sur une plateforme serverless. Décision explicitement
  reportée par l'utilisateur pour avancer maintenant.
- Zones de livraison gérées **par vendeur**, pas par produit (cohérent avec
  le schéma existant et le checkout de la phase 3) — accessibles depuis
  `/vendeur/produits`, pas dans le formulaire produit lui-même.
- `src/lib/auth-client.ts` corrigé pour utiliser `inferAdditionalFields` :
  sans ce plugin, le client Better Auth ignore `role`/`phone`/etc., et
  `session.user.role` ne type-check pas côté composants client.
- Trois comptes de test (`acheteur@test.local`, `vendeur@test.local`,
  `admin@test.local`, mdp `password1234`) créés par `npm run db:seed` via
  l'API Better Auth (donc avec un vrai mot de passe hashé) — les vendeurs du
  seed catalogue (Teranga Style, Dakar Tech, Saveurs du Sénégal) n'ont
  volontairement pas de compte connectable, ce sont des données de démo, pas
  des utilisateurs.

### Notes techniques (back-office admin)

- `src/lib/audit/log.ts` — `logAuditEvent()`, partagé entre admin, vendeur et
  acheteur (déplacé hors de `admin/actions.ts` pour être réutilisable).
  Couvre maintenant 11 actions à travers les trois rôles : côté admin
  (`seller.verify`, `user.suspend`, `user.unsuspend`, `product.delete`),
  côté vendeur (`product.create`, `product.update`, `product.delete`,
  `order.status_update`, `seller.verification_request`), côté acheteur
  (`order.create`, `review.create`). `order.create` est loggé **dans la même
  transaction** que la commande elle-même (`create-order.ts`) — la trace et
  la commande naissent ou échouent ensemble. Les autres actions loggent après
  écriture réussie, en vérifiant le nombre de lignes affectées (`.returning()`)
  plutôt que de logger inconditionnellement. Vérifié en base pour chacune des
  11 actions : acteur, action, cible et métadonnées corrects.
- Suspension : double garde contre l'auto-suspension et la suspension d'un
  autre admin — à la fois dans l'UI (bouton absent pour les comptes admin) et
  dans `suspendUserAction` elle-même (rejette même si l'UI était contournée).
- Catégories : migrées d'une liste codée en dur (`catalog/categories.ts`) vers
  une table (`category`), avec FK `ON DELETE RESTRICT` depuis `product`. Bug
  trouvé et corrigé pendant les tests : `drizzle-orm` enveloppe l'erreur
  Postgres dans `DrizzleQueryError`, le vrai code d'erreur (`23503`) est sur
  `error.cause.code`, pas `error.code` — le premier test de suppression d'une
  catégorie utilisée est parti en 500 non intercepté avant correction.
  `isCategorySlug`/`categoryLabel` sont devenus asynchrones (lecture en base) :
  une dizaine de fichiers appelants mis à jour (pages, formulaire produit
  vendeur, sitemap, validation Zod côté serveur).
- Suppression de produit par un admin réutilise `deleteProductImage` du
  module vendeur (`src/lib/seller/upload.ts`) : même nettoyage des fichiers
  sur disque que la suppression par le vendeur propriétaire.
- Page commandes admin volontairement **lecture seule** (pas de changement de
  statut) : le changement de statut reste une action vendeur, l'admin
  n'intervient pas dans l'exécution des commandes au quotidien.

**Critère d'acceptation :** aucune donnée sensible accessible sans passer par
`requireSeller` ou `requireAdmin` (vérifié : un compte `acheteur` reçoit un
307 vers `/` sur toute route `/vendeur/*` et `/admin/*`), et toute action
privilégiée laisse une trace dans `audit_log` — **atteint**, vérifié en base
pour les 11 actions couvertes à travers les trois rôles (admin, vendeur,
acheteur). Restent hors périmètre : les actions panier (ajout/retrait,
haute fréquence, pas des décisions à auditer) et les actions vendeur mineures
(gestion des zones de livraison, retrait d'image).

---

## Phase 5 — Reversements et conformité · ⬜

**Objectif :** la partie la plus structurante juridiquement — vous encaissez
pour le compte de tiers.

- [ ] Alimentation de `sellerProfile.balanceXof` à la livraison
- [x] Commission de plateforme prélevée et traçable — était déjà calculée par
      commande (`order.commissionXof`, `core/pricing`), maintenant **affichée**
      au vendeur (CA brut vs net, `/vendeur`)
- [ ] Génération et exécution des payouts
- [x] Remboursements et annulations, avec flux inverse tracé — workflow
      demande (acheteur) → approbation (vendeur, ou admin) → exécution
      (admin) construit et vérifié de bout en bout. **Le virement lui-même
      reste manuel** : PayDunya n'expose pas d'API de remboursement vérifiée
      (le site de doc bloque les requêtes automatisées ; seule une API de
      déboursement générique existe, non vérifiée précisément — pas
      d'invention d'intégration sans confirmation, même principe que pour le
      paiement). `refund_request` trace qui a demandé, jugé et exécuté.
- [x] Export comptable — CSV commandes et utilisateurs depuis `/admin`
      (BOM UTF-8 pour Excel). Pas encore de format compta dédié (écritures,
      TVA) — juste un export brut des données pour l'instant.
- [ ] CGV, politique de confidentialité et mentions légales rédigées
- [ ] Conformité loi 2008-12 / CDP : registre, droit d'accès et de suppression

**Critère d'acceptation :** pour tout vendeur, `balance = Σ ventes livrées −
Σ commissions − Σ payouts`, vérifié par un test.

### Notes techniques (remboursements)

- Le vendeur juge la légitimité de la demande (produit défectueux, non
  conforme…) ; l'admin exécute le virement, parce que les paiements
  PayDunya transitent par le compte **de la plateforme**, pas celui de
  chaque vendeur individuellement — un vendeur ne peut pas rembourser
  directement même s'il le voulait.
- `refund_request.order_id` n'a pas de contrainte d'unicité en base : le
  garde-fou contre les doublons est applicatif (vérifié avant insertion).
  Suffisant vu le volume attendu, à durcir si besoin plus tard.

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

**La demande de compte marchand** (PayDunya) conditionnait la phase 3 et
prenait souvent plusieurs semaines à être validée. **Compte validé** : cette
dépendance est levée, la phase 3 peut démarrer sans attendre dès que la
phase 2 est terminée.

| Dépendance externe | Bloque | État |
|---|---|---|
| Compte marchand paiement (PayDunya) | Phase 3 | ✅ Validé |
| Base PostgreSQL en production | Phase 2 | ⬜ À provisionner (Neon/Supabase) |
| Domaine `senegalmarket.sn` | Phase 6 | ⬜ Avant la phase 5 |
| Rédaction juridique des CGV | Phase 5 | ⬜ Pendant la phase 4 |

---

## Décisions ouvertes

1. **Hébergement** — Vercel (spécialisé Next.js) ou Railway (app et base au
   même endroit). Encore à trancher ; reporté après la phase 2.
2. **Prestataire de paiement** — ✅ Tranché : PayDunya, compte marchand validé.
3. **Modèle économique** — commission par transaction, abonnement vendeur, ou
   mixte. Conditionne le schéma des payouts en phase 5. Le code applique
   aujourd'hui une commission de 5 % paramétrable (`COMMISSION_RATE_BPS`).
4. **Wolof** — en v1 ou plus tard. Peu coûteux si l'internationalisation est
   prévue dès la phase 2, cher si ajouté après coup.
