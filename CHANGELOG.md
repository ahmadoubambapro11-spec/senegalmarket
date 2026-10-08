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

### Ajouté — Catalogue public (phase 2, en cours)

- Page d'accueil et pages catégorie (`/categorie/[category]`), rendues côté
  serveur et indexables
- Fiches produit (`/produits/[slug]`) en ISR, avec `generateMetadata`, Open
  Graph et données structurées `schema.org/Product`
- Recherche plein texte PostgreSQL : colonne `search_vector` (`tsvector`)
  générée par Postgres, index GIN, classement par `ts_rank`
- Filtres catégorie et prix en SQL, pilotés par l'URL (formulaires GET, sans
  JS) — le filtre par note attend les avis de la phase 3
- `sitemap.xml` et `robots.txt` générés (`src/app/sitemap.ts`, `robots.ts`)
- `src/lib/db/seed.ts` (`npm run db:seed`) — jeu de données de démonstration
- `src/lib/catalog/` — couche d'accès catalogue (`queries.ts`), catégories
  (`categories.ts`) et filtres (`filters.ts`)

### Ajouté — Tunnel d'achat (phase 3, en cours)

- Pages `/connexion` et `/inscription` — UI manquante pour Better Auth,
  découverte comme prérequis en construisant le checkout
- Panier persistant par cookie (`src/lib/cart/`) — ne stocke que des
  identifiants produit et des quantités, jamais de prix
- `src/lib/orders/create-order.ts` — création de commande transactionnelle
  par vendeur : décrément de stock par `UPDATE … WHERE stock >= qty` (évite
  la course entre acheteurs concurrents) et écriture de la commande dans la
  même transaction, ou rien. Vérifié : rejet atomique sur stock insuffisant
  ou zone de livraison invalide, sans effet de bord.
- Pages `/panier`, `/commande` (checkout multi-vendeur) et suivi de commande
  acheteur (`/commandes`, `/commandes/[reference]`)
- `src/lib/payments/paydunya.ts` — client HTTP PayDunya (création et
  confirmation de facture), `src/app/api/webhooks/paydunya/route.ts` —
  webhook IPN avec secret partagé + vérification du hash SHA-512 de la clé
  maître + **reconfirmation systématique via l'API** avant de marquer une
  commande payée (le hash IPN authentifie l'expéditeur, pas le contenu du
  corps de la requête). Testé contre l'API sandbox réelle : création de
  facture, confirmation, rejet de secret/hash invalide, non-marquage payé
  sur facture réellement impayée, idempotence sur rejeu de webhook.
- `/paiement/[reference]` — crée (ou réutilise) la facture PayDunya et
  redirige vers le paiement hébergé ; bouton « Payer » sur `/commandes` et
  `/commandes/[reference]` tant que le paiement est en attente

### Ajouté — Espace vendeur (phase 4, en avance sur l'ordre prévu)

- `/vendeur` : tableau de bord (produits publiés, vues, commandes en
  attente, chiffre d'affaires, dernières commandes)
- `/vendeur/produits` : CRUD complet — création et modification avec upload
  d'images (stockage local temporaire, `public/uploads/products/`),
  caractéristiques libres, prix négociable, description obligatoire ;
  suppression avec nettoyage des fichiers ; gestion des zones de livraison
  (par vendeur, pas par produit)
- `/vendeur/commandes` : changement de statut (en attente, confirmée,
  expédiée, livrée, annulée), affichage distinct du statut de paiement
- `/vendeur/avis` et `/vendeur/analytiques` (vues/ventes/CA par produit)
- `product.priceNegotiable` ajouté au schéma, `product.description` devient
  `NOT NULL` — migration `drizzle/0002_odd_puck.sql`
- `src/lib/auth-client.ts` : ajout du plugin `inferAdditionalFields`,
  nécessaire pour que `session.user.role` soit typé côté client
- Comptes de test `acheteur@test.local` et `vendeur@test.local` créés par
  `npm run db:seed` via l'API Better Auth (mot de passe réel, hashé)
- Note moyenne + nombre d'avis sur le tableau de bord vendeur
- Analytiques restructurées en trois sections : top produits par nombre de
  commandes (métrique propre, distincte du CA et des vues — vérifiée avec des
  données où le classement diverge selon la métrique), CA par catégorie, vues
  par produit
- Demande de badge « Vendeur Vérifié » côté vendeur (`/vendeur`, bandeau +
  action), affiché sur la fiche produit publique une fois le vendeur vérifié.
  La validation de la demande reste à construire côté admin.

### Ajouté — Espace acheteur (revue du catalogue et de la fiche produit)

- Tri catalogue (prix croissant/décroissant, mieux notés) sur les pages
  catégorie et recherche, en plus du filtre prix déjà existant
- Note moyenne, délai de livraison indicatif et badge « Vendeur Vérifié » sur
  les cartes produit (grille) — jusqu'ici visibles seulement sur la fiche
  produit
- Fiche produit enrichie : liste des zones de livraison du vendeur, avis
  clients, section « Contacter le vendeur » (WhatsApp/téléphone)
- Bouton « Négocier sur WhatsApp » quand le prix est négociable — proposé en
  plus du bouton d'achat direct, jamais à sa place
- Formulaire de dépôt d'avis (1-5 étoiles + commentaire) sur les commandes
  livrées (`/commandes/[reference]`) — un avis par article acheté, vérifié de
  bout en bout jusqu'à l'affichage public
- `sellerProfile.whatsapp` et `user.phone` renseignés pour les vendeurs de
  démonstration du seed

### Ajouté — Back-office admin (phase 4)

- `/admin` : vue globale (acheteurs, vendeurs, produits, commandes, CA total,
  demandes de vérification en attente)
- `/admin/utilisateurs` : liste filtrable (tous / acheteurs / vendeurs / en
  attente de vérification), validation des demandes de badge « Vendeur
  Vérifié », suspension et réactivation de compte
- `/admin/produits` : vue de tous les produits de la plateforme, suppression
- `/admin/commandes` : vue de toutes les commandes, lecture seule
- `/admin/analytiques` : répartition des utilisateurs par rôle, produits par
  catégorie, CA global
- Journal d'audit (`audit_log`) alimenté sur les 4 actions admin
  (`seller.verify`, `user.suspend`, `user.unsuspend`, `product.delete`) —
  acteur, action, cible et horodatage vérifiés en base après chaque test
- Garde-fous : un admin ne peut ni se suspendre lui-même ni suspendre un
  autre admin (UI + vérification serveur)
- Compte de test `admin@test.local` (mdp `password1234`) créé par
  `npm run db:seed`
- Journal d'audit étendu aux trois rôles : `src/lib/audit/log.ts` (module
  partagé, déplacé hors de `admin/actions.ts`) couvre désormais 11 actions —
  admin (`seller.verify`, `user.suspend`, `user.unsuspend`, `product.delete`),
  vendeur (`product.create`, `product.update`, `product.delete`,
  `order.status_update`, `seller.verification_request`), acheteur
  (`order.create`, `review.create`). `order.create` est écrit dans la même
  transaction que la commande. Vérifié en base pour chacune des 11 actions.

### Ajouté — Améliorations transverses (revue post-implémentation)

- Rate limiting en base (`rate_limit_hit`, fenêtres fixes) sur la recherche
  (30/min/IP) et le dépôt d'avis (5/heure/compte) — pas de compteur en
  mémoire, reste correct multi-instance. Vérifié : requêtes bloquées après la
  limite.
- CA net vs brut sur le tableau de bord vendeur (la commission était déjà
  calculée par commande, juste jamais affichée)
- Alertes stock bas / rupture sur `/vendeur/produits` et le tableau de bord
- Catégories administrables (`/admin/categories`) — table `category` en base
  avec contrainte FK (`product.category → category.slug`, `ON DELETE
  RESTRICT`) au lieu d'une liste codée en dur. Bug trouvé et corrigé en test :
  `drizzle-orm` enveloppe l'erreur Postgres, le code d'erreur est sur
  `error.cause.code` et non `error.code`.
- Export CSV commandes et utilisateurs (`/admin/export/*`, BOM UTF-8 pour Excel)
- Workflow de remboursement : demande (acheteur) → approbation (vendeur ou
  admin) → exécution (admin uniquement — les paiements PayDunya transitent
  par le compte de la plateforme, pas celui du vendeur). Le virement reste
  manuel : PayDunya n'expose pas d'API de remboursement vérifiée. Vérifié de
  bout en bout, y compris le passage de la commande en « annulée » à
  l'exécution.
- Suite e2e Playwright (`e2e/`, `npm run test:e2e`) sur les parcours
  critiques : authentification et garde d'accès par rôle, achat (produit →
  panier → commande → redirection réelle vers le paiement PayDunya sandbox),
  modération produit (soumission → invisible du catalogue → approbation →
  visible, et rejet avec motif → resoumission → retour en file). Tourne
  contre l'application réelle et la base de données seedée (comptes de test),
  pas de mocks. Branchée en CI (`.github/workflows/ci.yml`, job `e2e`) :
  Postgres en service container, migration + seed + build + `next start`
  puis la suite. Nécessite trois secrets du repo GitHub —
  `PAYDUNYA_MASTER_KEY`, `PAYDUNYA_PRIVATE_KEY`, `PAYDUNYA_TOKEN` (mêmes
  valeurs que `.env.local`) — à ajouter manuellement (Settings → Secrets and
  variables → Actions) : pas de `gh` CLI ni de token disponibles dans
  l'environnement pour les configurer à distance. Tant qu'ils ne sont pas
  renseignés, le job `e2e` échouera au test d'achat (facture PayDunya non
  créable) sans affecter le job `verify` (typecheck/tests/build), qui reste
  indépendant. À lancer aussi en local (`npm run dev` puis `npm run
  test:e2e` dans un second terminal, base migrée et seedée au préalable).
- Libération automatique du stock des commandes bloquées : le stock est
  décrémenté à la création de la commande (`create-order.ts`), pas à la
  confirmation du paiement — un acheteur qui abandonne son paiement bloquait
  donc le stock indéfiniment. `releaseExpiredOrders()`
  (`src/lib/orders/expire-stale-orders.ts`) restocke, annule la commande
  (`echoue`/`annulee`) et journalise (`order.expire`, acteur système) toute
  commande `en_attente` dont le paiement est resté `initie` plus de 60
  minutes. Pas d'infrastructure de tâches planifiées sur ce projet : appelée
  en lazy à chaque affichage d'une liste ou d'un détail de commande
  (acheteur, vendeur, admin) et avant la (re)création d'une facture PayDunya
  — idempotent, sans risque à rappeler à chaque chargement de page. Vérifié
  de bout en bout : commande créée, stock décrémenté, commande vieillie
  artificiellement en base, stock restauré et commande annulée après visite
  d'une page listant les commandes, message explicite affiché à l'acheteur.
- Politique de retour par produit — champ facultatif `product.return_policy`
  (migration `drizzle/0005_tired_giant_man.sql`), renseigné par le vendeur
  sur le formulaire produit, affiché sur la fiche publique. Vide, une mention
  générique renvoyant vers le workflow de remboursement existant s'affiche à
  la place — jamais de silence sur le sujet. Vérifié de bout en bout : valeur
  personnalisée sauvegardée et affichée publiquement, fallback générique
  affiché pour les produits sans politique renseignée.
- File de modération des produits (`/admin/moderation`) : un produit vendeur
  ne peut plus atteindre `publie` directement — création ou resoumission
  amène au statut `en_attente_moderation`, invisible du catalogue public tant
  qu'un admin n'a pas approuvé. Rejet avec motif obligatoire
  (`product.moderation_note`), affiché au vendeur avec un bouton « Corriger
  et resoumettre ». Édition de contenu (`updateProductAction`) et transitions
  de statut (`submitForModerationAction`, `archiveProductAction`,
  `republishProductAction`, `approveProductAction`, `rejectProductAction`)
  sont des actions strictement séparées, pour qu'une simple modification de
  fiche ne puisse jamais changer son statut de modération en douce. Un
  produit republié après archivage repasse par la file plutôt que de revenir
  directement `publie`, au cas où son contenu ait changé entre-temps. Bandeau
  d'alerte sur `/admin` quand la file n'est pas vide. Vérifié de bout en bout
  en HTTP réel (soumission, invisibilité pré-approbation, approbation, rejet,
  resoumission, archivage, republication).

### Ajouté — Notifications SMS (Orange SMS Pro)

- SMS automatique à l'acheteur sur 3 étapes de commande (confirmée, expédiée,
  livrée) — `sms_notification` (migration `drizzle/0007_lethal_harrier.sql`)
  trace chaque envoi, avec une contrainte unique `(order_id, type)` qui
  garantit l'idempotence au niveau base plutôt qu'applicatif : la ligne est
  réservée par `INSERT ... ON CONFLICT DO NOTHING` *avant* l'appel à Orange,
  donc un rejeu du webhook PayDunya ou un double clic vendeur ne peut jamais
  produire un SMS en double.
- Branché aux deux points qui font passer une commande à `confirmee` (l'action
  de statut vendeur **et** le webhook PayDunya) ainsi qu'aux transitions
  `expediee`/`livree`. Appelé systématiquement après le commit, jamais dans
  la transaction, et jamais attendu (`void`) : un SMS est une notification,
  pas une condition — son échec ou sa lenteur ne doit ni bloquer ni ralentir
  le changement de statut réel.
- Message neutre pour la confirmation (« commande confirmée », sans mention
  du vendeur) puisque deux déclencheurs différents y mènent.
- Pas de retry automatique (cohérent avec l'absence d'infrastructure de
  tâches planifiées sur ce projet, même contrainte que `releaseExpiredOrders`)
  — à la place, bandeau + page `/admin/notifications-sms` listant les SMS
  `echoue` et ceux restés `en_attente` plus de 10 minutes (signe que l'appel
  Orange n'a jamais abouti), avec un renvoi manuel qui **met à jour la ligne
  existante** plutôt que d'en créer une nouvelle.
- **Mode dry-run automatique** tant que `ORANGE_SMS_CLIENT_ID`/
  `ORANGE_SMS_CLIENT_SECRET` sont absents (compte Orange pas encore créé) :
  aucun appel réseau, message loggé, résultat simulé en succès — permet de
  vérifier toute la mécanique (réservation, gabarits, historique, renvoi)
  sans compte réel.
- Contrat exact de l'API Orange SMS Pro **non vérifié** contre un compte réel
  (à la différence de PayDunya, testé contre le sandbox) : endpoints par
  défaut alignés sur le pattern générique Orange Developer (OAuth2
  `client_credentials` + SMS Messaging API), à confirmer une fois les
  identifiants obtenus — notamment si un DLR (accusé de livraison) existe
  pour ce produit précis. Le webhook `/api/sms/dlr` n'est donc pas construit
  dans cette passe.
- Bug trouvé et corrigé en test : interpoler un `Date` JS directement dans un
  template `sql` brut de Drizzle casse l'encodage des paramètres du driver
  postgres.js (`ERR_INVALID_ARG_TYPE`, provoquait un 500 sur `/admin`) —
  corrigé en passant par les combinateurs typés (`lt`, `and`, `or`) plutôt
  que par une interpolation manuelle, même pattern que `releaseExpiredOrders`.
- Vérifié de bout en bout en HTTP réel : envoi sur les 3 statuts, idempotence
  sur rejeu du même changement de statut (contrainte unique, pas de doublon
  en base), bandeau et page admin corrects, renvoi manuel qui réutilise la
  ligne existante (vérifié par ID) plutôt que d'en créer une seconde.

### Ajouté — Vendeurs particuliers (façon Vinted)

- Différenciation boutique (`professionnel`) / particulier (`particulier`) sur
  `sellerProfile.sellerType` (migration `drizzle/0006_late_inertia.sql`) —
  réutilise entièrement l'infrastructure vendeur existante (CRUD produit,
  modération, commandes) plutôt que de dupliquer un parcours « vente rapide ».
- **Flux self-service « Devenir vendeur » (`/vendre`)** — n'existait sous
  aucune forme avant (la création de `sellerProfile` ne passait que par le
  script de seed) : combler ce manque était un prérequis pour que qui que ce
  soit puisse ouvrir un compte particulier. Un acheteur choisit particulier
  (vend sous son propre nom, pas de nom de boutique) ou professionnel (nom de
  boutique requis) ; promotion de rôle en écriture directe en base, même
  schéma que les promotions admin existantes (`role` reste `input: false`
  côté Better Auth).
- Le badge « Vendeur Vérifié » reste **réservé aux professionnels** — refusé
  à la fois dans l'UI (bandeau masqué) et côté serveur
  (`requestVerificationAction` filtre sur `sellerType`), défense en profondeur
  plutôt que confiance dans le seul masquage visuel.
- Badge « Particulier » sur les cartes produit et la fiche produit publique.
- `/occasion` — catalogue filtré aux seuls articles de vendeurs particuliers,
  même moteur de filtres prix/tri que les pages catégorie
  (`getPublishedProducts({ sellerType: 'particulier' })`), lien depuis la
  page d'accueil, entrée sitemap.
- Compte de test `particulier@test.local` (mdp `password1234`, 3 articles
  d'occasion) ajouté au seed pour démontrer la fonctionnalité immédiatement.
- Vérifié de bout en bout en HTTP réel : catalogue `/occasion` correct,
  bandeau/bouton de vérification absents pour un particulier, un vendeur
  professionnel sans nom de boutique est rejeté à la création, promotion
  self-service réussie pour les deux types, un vendeur déjà promu est
  redirigé hors de `/vendre`.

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
