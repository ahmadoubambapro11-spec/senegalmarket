# Senegal Market — Audit technique & plan de refonte

> Document d'architecture. Analyse de l'existant, failles bloquantes, stack cible et plan de migration par phases.

---

## 1. Diagnostic de l'existant

### 1.1 Ce que contient réellement le dépôt

| Élément | État |
|---|---|
| `index.html` | 1 499 lignes / 101 Ko — **toute l'application** (HTML + CSS + JS) |
| `public/index.html` | **Copie octet pour octet** du précédent (duplication manuelle) |
| `firebase.json` | Hosting seul — aucun `headers`, aucun cache, aucun rewrite d'API |
| `.firebaserc` | **Absent** |
| `firestore.rules` / `storage.rules` | **Absents du dépôt** (les règles n'existent que dans le README) |
| `package.json`, tests, CI, linter | **Absents** |
| PWA (manifest + service worker) | **Absents** — le README l'annonce, le code ne l'implémente pas |

### 1.2 Métriques du fichier unique

- 75 fonctions dans une portée globale unique, exposées via l'objet `SM`
- **98 handlers `onclick=` inline** dans le HTML
- **39 injections `innerHTML`** par template literals, **sans échappement**
- 290 lignes de CSS inline, 802 lignes de JS inline
- 0 test, 0 build, 0 typage

### 1.3 Constat

Le produit fonctionne et couvre un périmètre fonctionnel large (public / acheteur / vendeur / admin). Le problème n'est pas l'ambition, c'est que **toute la logique métier et toute la logique de sécurité vivent dans le navigateur de l'utilisateur**. Un client web n'est pas un lieu de confiance : tout ce qui y est décidé peut être modifié par n'importe qui via la console du navigateur.

---

## 2. Failles bloquantes (à traiter avant toute mise en production réelle)

Ces points sont classés par gravité. Les quatre premiers sont exploitables en quelques lignes depuis la console d'un navigateur, par n'importe quel compte inscrit.

### 🔴 C1 — Élévation de privilège vers administrateur

Le rôle est écrit par le client à l'inscription (`index.html:1403`) :

```js
await setDoc(doc(db,'users',cred.user.uid), { ..., role: selRole, ... });
```

Et la règle Firestore autorise l'utilisateur à réécrire son propre document :

```js
match /users/{userId} {
  allow read, write: if request.auth != null && (request.auth.uid == userId || ...);
}
```

**Exploit :** tout utilisateur inscrit exécute `updateDoc(doc(db,'users',monUid),{role:'admin'})` et obtient le tableau de bord admin complet — liste de tous les utilisateurs, suspension de comptes, suppression de tout produit.

**Correctif :** `role` doit être un *custom claim* Firebase Auth (ou une colonne serveur), écrit **uniquement** par une fonction serveur privilégiée. Les règles doivent refuser toute écriture du champ `role` par le client.

### 🔴 C2 — Toutes les commandes sont lisibles et modifiables par tout compte

```js
match /orders/{orderId} { allow read, write: if request.auth != null; }
```

**Exploit :** un compte créé en 30 secondes lit l'intégralité de la collection `orders` — **nom, prénom, téléphone, adresse de livraison et historique d'achat de tous les clients**. Il peut aussi passer n'importe quelle commande en `livree` ou la supprimer.

C'est une fuite de données personnelles à grande échelle, avec les conséquences légales associées (loi sénégalaise n° 2008-12 sur la protection des données à caractère personnel, compétence de la CDP).

### 🔴 C3 — Les produits de tous les vendeurs sont modifiables par tout compte

```js
match /products/{productId} { allow write: if request.auth != null; }
```

**Exploit :** un concurrent modifie les prix, le stock ou supprime le catalogue entier d'un autre vendeur. Aucune vérification de `sellerId == request.auth.uid`.

### 🔴 C4 — Prix et totaux calculés côté client

`doCheckout()` (`index.html:1062`) construit la commande à partir du panier en mémoire et écrit `price`, `subtotal` et `total` directement dans Firestore.

**Exploit :** l'acheteur modifie `cart[0].price = 1` avant de valider et commande un téléphone à 1 FCFA. La commande apparaît légitime dans le tableau de bord du vendeur.

**Correctif :** le montant doit être recalculé côté serveur à partir des prix en base, et la commande créée par une fonction serveur — jamais par une écriture client directe.

### 🔴 C5 — XSS stocké, avec chaînage vers le compte admin

Les données saisies par les utilisateurs sont injectées telles quelles dans le DOM via `innerHTML`. Exemple (`index.html:1344`) :

```js
list.innerHTML = adminProducts.map(p => `<div class="au-row">...${p.name}...`).join('');
```

**Exploit :** un vendeur crée un produit nommé `<img src=x onerror="...">`. Le script s'exécute dans le navigateur de **l'administrateur** quand il ouvre son tableau de bord, avec sa session. Combiné à C1/C2, cela donne un contrôle complet de la plateforme.

**Correctif :** ne jamais concaténer de données utilisateur dans du HTML. Un framework à rendu par défaut échappé (React/Svelte) élimine structurellement cette classe de bug.

### 🟠 C6 — Avis non vérifiés

`allow write: if request.auth != null` sur `reviews`, sans lien avec une commande livrée. Les notes — argument de vente central d'une marketplace — sont falsifiables à volonté, à la hausse pour soi comme à la baisse pour un concurrent.

### 🟠 C7 — Paiements simulés

Aucun encaissement réel. Une commande est marquée payée sans qu'un centime ne circule. C'est cohérent avec un prototype, mais cela signifie que **la brique la plus risquée du projet n'a pas encore été écrite**.

### 🟠 C8 — Règles de sécurité hors du dépôt

Les règles ne sont ni versionnées, ni testées, ni déployées automatiquement. Personne ne peut relire un diff de règles, et rien n'empêche une modification manuelle dans la console Firebase de tout ouvrir sans trace.

---

## 3. Problèmes de structure, de performance et de coût

### 3.1 Structure

- **Fichier unique de 101 Ko** : impossible à relire en revue, à tester unitairement, ou à faire évoluer à plusieurs. Toute modification touche le même fichier — conflits Git systématiques dès le deuxième contributeur.
- **Duplication `index.html` ↔ `public/index.html`** : la procédure de déploiement du README est un `cp` manuel. Une seule oubli et la production diverge silencieusement de la source.
- **État global mutable** : `user`, `profile`, `cart`, `allProducts`, `editingPid`, `pendingPhotos`… 15 variables globales modifiées depuis n'importe quelle fonction. Les bugs d'état (panier fantôme, édition du mauvais produit) sont structurellement probables.
- **Aucun typage** : `parseInt(selDelivery.price)||0` en cascade partout. Une faute de frappe sur un nom de champ Firestore ne se voit qu'en production.

### 3.2 Performance et coût Firestore

| Problème | Localisation | Impact |
|---|---|---|
| Lecture de collections entières sans `limit()` | `index.html:797, 804, 1304` | À 10 000 produits, **10 000 lectures facturées par affichage de page d'accueil** |
| Tableau de bord admin | `index.html:1304` | Charge `users` + `products` + `orders` **en entier** à chaque ouverture |
| Recherche et filtres | `filterProducts()` | Exécutés en JavaScript sur l'ensemble du catalogue téléchargé côté client |
| Images non compressées | `handlePhotos()` | Le fichier brut de l'appareil photo (3–8 Mo) est lu en base64 puis uploadé tel quel |
| Aucun cache HTTP | `firebase.json` | Pas d'en-têtes `Cache-Control` |

Le point image est le plus coûteux dans le contexte sénégalais : un catalogue de photos non redimensionnées consomme le forfait data des acheteurs sur mobile et fait s'effondrer le taux de conversion sur 3G.

### 3.3 Référencement — angle mort majeur

L'application affiche **tout** son contenu par JavaScript après authentification et requêtes Firestore. Le HTML servi à un robot d'indexation ne contient aucune fiche produit.

Conséquence : **Google n'indexe aucun produit de la marketplace**. Pour une place de marché, dont la première source d'acquisition gratuite est la recherche organique sur des requêtes du type « téléphone Samsung Dakar », c'est un handicap commercial de premier ordre. C'est, à mon sens, l'argument technique le plus fort en faveur d'un changement de socle.

### 3.4 Écarts entre le README et le code

- **PWA annoncée, non implémentée** : aucun manifest, aucun service worker. Le site n'est pas installable et ne fonctionne pas hors ligne.
- **Pages légales (CGV, confidentialité, mentions)** : présentes sous forme de fonction `legal()` mais sans contenu juridique réel.
- **Notifications SMS/email** : absentes.

---

## 4. Périmètre fonctionnel cible

Reconstitué à partir du README et du code existant. *Le lien de conversation partagé (`claude.ai/share/...`) n'est pas lisible par mes outils — la page renvoyée ne contient aucun contenu exploitable. Si des fonctionnalités décidées dans cette discussion n'apparaissent pas ci-dessous, copiez-les-moi et j'intègre.*

### 4.1 Existant à conserver

**Visiteur** — catalogue public, recherche, filtres (catégorie / prix / note), fiches produit, incitation à l'inscription.

**Acheteur** — inscription/connexion, panier multi-quantités, choix de zone de livraison avec frais automatiques, paiement, suivi de commande (5 statuts), avis et notes, contact vendeur (téléphone + WhatsApp).

**Vendeur** — tableau de bord statistique (produits, vues, commandes, CA, note moyenne), CRUD produits, upload photos, caractéristiques personnalisées, zones et frais de livraison configurables, gestion des commandes reçues, analytique (CA par catégorie, top produits), demande de badge « Vendeur Vérifié ».

**Admin** — vue utilisateurs, validation des vérifications vendeur, suspension de comptes, gestion produits et commandes, statistiques globales.

### 4.2 À construire (annoncé mais absent)

1. **Paiement réel** — Wave, Orange Money, Free Money, Mixx By Yas, E-Money, Wizall, cartes, PayPal
2. **Notifications** — SMS et email sur changement de statut de commande
3. **PWA véritable** — manifest, service worker, catalogue consultable hors ligne
4. **Pages légales réelles** — CGV, confidentialité, mentions
5. **Domaine personnalisé** — `senegalmarket.sn`
6. **Application mobile**

### 4.3 À ajouter — indispensable à une marketplace en production

Ces briques ne sont pas dans le README mais leur absence bloquera l'exploitation :

- **Reversement aux vendeurs (payout)** — vous encaissez pour le compte de tiers. Il faut un registre des soldes vendeurs, une commission de plateforme, et un processus de virement traçable. C'est la fonction la plus structurante et la plus risquée juridiquement.
- **Gestion de stock atomique** — décrémenter le stock dans la même transaction que la commande, sous peine de survente.
- **Remboursements et annulations** — flux inverse du paiement, avec traçabilité.
- **Messagerie interne acheteur ↔ vendeur** — aujourd'hui le contact sort de la plateforme via WhatsApp, ce qui rend tout litige inarbitrable.
- **Modération** — file de validation des nouveaux produits, signalement, gestion des contrefaçons et produits interdits.
- **Journal d'audit** — qui a suspendu quel compte, qui a changé quel prix, quand.
- **Bilingue français / wolof** — élargit sensiblement l'audience adressable.

---

## 5. Stack technique recommandé

### 5.1 Recommandation

**Next.js (App Router) + TypeScript + PostgreSQL + Drizzle ORM**, déployé sur un hébergeur avec région européenne, base PostgreSQL managée, images servies par un CDN avec transformation à la volée.

| Couche | Choix | Pourquoi celui-ci |
|---|---|---|
| Framework | **Next.js, App Router, TypeScript** | Rend les fiches produit côté serveur → indexables par Google. Server Actions = logique métier exécutée côté serveur sans écrire d'API REST séparée. Un seul langage sur toute la pile. |
| Rendu | **RSC + ISR** sur le catalogue | Pages produit en HTML statique régénéré, servies depuis un CDN. Chargement rapide sur 3G, coût quasi nul. |
| Base de données | **PostgreSQL** (Neon, Supabase ou Railway) | Une marketplace est fondamentalement relationnelle : commandes → lignes → produits → vendeurs → soldes. Les transactions ACID sont **obligatoires** pour le stock et les paiements — Firestore ne les offre pas dans ce cas d'usage. Recherche plein texte native, agrégats SQL (CA par catégorie en une requête au lieu de télécharger toute la collection). |
| ORM | **Drizzle** | Typage strict de bout en bout, SQL généré lisible, migrations versionnées dans Git. |
| Authentification | **Better Auth** ou **Supabase Auth** | Rôles gérés côté serveur, sessions httpOnly. Le rôle n'est jamais écrit par le client (corrige C1). |
| Validation | **Zod** | Un schéma unique valide le formulaire et l'entrée serveur. |
| UI | **Tailwind CSS + shadcn/ui** | Échappement HTML par défaut (corrige C5). Composants accessibles, pas de dépendance à une librairie de composants fermée. |
| Images | **Next/Image + Cloudinary ou UploadThing** | Redimensionnement et AVIF/WebP automatiques. Une photo de 4 Mo devient 40 Ko. |
| Paiement | **PayDunya** ou **CinetPay** (agrégateur) | Une seule intégration couvre Wave, Orange Money, Free Money, Wizall et les cartes. Évite N intégrations bancaires séparées. **Stripe** en complément pour l'international. |
| Notifications | **Resend** (email) + **Twilio** ou passerelle SMS locale | |
| Tâches asynchrones | **Inngest** ou **Trigger.dev** | Webhooks de paiement, relances, calcul des payouts — traités hors du cycle de requête, avec reprise sur erreur. |
| Tests | **Vitest** + **Playwright** | Priorité absolue aux tests sur le tunnel de commande et le paiement. |
| CI/CD | **GitHub Actions** | Lint + typecheck + tests + migrations à chaque PR. |
| Observabilité | **Sentry** + logs structurés | |

### 5.2 Pourquoi quitter le tout-Firebase

Firebase a bien servi pour le prototype. Il devient un frein sur quatre points précis :

1. **Pas de référencement** — le contenu n'existe que côté client (§3.3).
2. **Pas de transactions relationnelles** — impossible de garantir « décrémenter le stock **et** créer la commande **et** débiter, ou rien ». Une survente en pleine campagne est une question de temps.
3. **Coût qui suit le trafic, pas le chiffre d'affaires** — la facturation à la lecture punit précisément ce qu'une marketplace recherche : beaucoup de visiteurs qui parcourent le catalogue sans acheter. Un PostgreSQL managé à coût fixe est bien plus prévisible.
4. **Agrégats coûteux** — chaque statistique du tableau de bord exige de télécharger les collections entières. En SQL, c'est un `GROUP BY`.

### 5.3 Alternative si vous voulez rester sur Firebase

Si le coût de migration est jugé trop élevé à court terme, une version restructurée du socle actuel reste défendable :

**Vite + React + TypeScript** pour le front, **Cloud Functions** pour toute la logique sensible (création de commande, webhooks de paiement, attribution des rôles), **règles Firestore versionnées et testées** dans le dépôt, **Firebase Extensions** pour le redimensionnement d'images.

Cela corrige C1 à C6 et rend le code maintenable. Cela ne corrige **ni le référencement, ni l'absence de transactions, ni le modèle de coût**. Je le vois comme une étape de transition valable, pas comme une cible.

### 5.4 Mobile

Ne pas démarrer par là. Une PWA correctement faite (installable, catalogue en cache, notifications push) couvre l'essentiel du besoin pour une fraction du coût. **Expo / React Native** quand le volume justifiera une présence sur les stores — le back-end Next.js sert alors les deux clients sans modification.

---

## 6. Architecture cible

```
senegalmarket/
├─ apps/
│  └─ web/
│     ├─ app/
│     │  ├─ (public)/          # catalogue, fiches produit — ISR, indexable
│     │  ├─ (buyer)/           # panier, commandes, avis
│     │  ├─ (seller)/          # tableau de bord vendeur
│     │  ├─ (admin)/           # back-office
│     │  └─ api/webhooks/      # callbacks paiement (signature vérifiée)
│     ├─ components/ui/
│     └─ lib/
├─ packages/
│  ├─ db/                      # schéma Drizzle + migrations
│  ├─ core/                    # logique métier pure, testable sans base
│  │  ├─ pricing/              # ← calcul des totaux, source unique de vérité
│  │  ├─ orders/
│  │  ├─ payments/
│  │  └─ payouts/
│  └─ shared/                  # schémas Zod, types partagés
├─ e2e/                        # Playwright — tunnel de commande
└─ .github/workflows/
```

**Règle structurante :** le calcul du prix d'une commande n'existe qu'à un seul endroit — `packages/core/pricing` — appelé côté serveur. Le client ne fait qu'afficher un montant qu'il n'a pas le pouvoir de décider.

### 6.1 Modèle de données (esquisse)

```
users            (id, email, phone, role, suspended_at, locale)
seller_profiles  (user_id, shop_name, verified_at, verification_requested_at, balance_xof)
products         (id, seller_id, name, slug, category, price_xof, stock, status, search_vector)
product_images   (product_id, url, position)
delivery_zones   (seller_id, zone, price_xof, delay)
orders           (id, buyer_id, seller_id, status, subtotal_xof, delivery_fee_xof, total_xof)
order_items      (order_id, product_id, name_snapshot, unit_price_snapshot, qty)
payments         (order_id, provider, provider_ref, status, amount_xof, raw_payload)
payouts          (seller_id, amount_xof, status, executed_at)
reviews          (product_id, order_item_id UNIQUE, author_id, rating, body)
audit_log        (actor_id, action, target_type, target_id, created_at)
```

Trois points volontairement appuyés :

- **Montants en entiers `xof`** — le franc CFA n'a pas de subdivision en usage. Jamais de flottant sur de l'argent.
- **`order_items` conserve un instantané** du nom et du prix — la commande d'hier ne doit pas changer parce que le vendeur a modifié son prix aujourd'hui.
- **`reviews.order_item_id` en contrainte d'unicité** — un avis exige un achat livré, et un seul avis par achat. Corrige C6 par le schéma plutôt que par du code.

---

## 7. Plan de migration

### Phase 0 — Colmater l'existant (2–3 jours) — *à faire maintenant*

Le site est en ligne. Tant que la refonte n'est pas livrée, les failles C1 à C5 sont exploitables en production.

- [ ] Versionner `firestore.rules` et `storage.rules` dans le dépôt
- [ ] `orders` : lecture et écriture restreintes à `buyerId` ou `sellerId`
- [ ] `products` : écriture restreinte à `sellerId == request.auth.uid`
- [ ] `users` : interdire au client d'écrire les champs `role`, `verified`, `suspended`
- [ ] Passer `role` en custom claim, attribué par une Cloud Function
- [ ] Échapper les données utilisateur dans les 39 appels `innerHTML`
- [ ] Supprimer `public/index.html` du dépôt, générer la copie au déploiement

*Si le trafic est encore négligeable, envisager de mettre le site en accès restreint le temps de la Phase 0. La fuite de données personnelles (C2) est le risque le plus difficile à rattraper après coup.*

### Phase 1 — Socle (1–2 semaines)

Monorepo, Next.js + TypeScript, PostgreSQL, schéma Drizzle, authentification avec rôles serveur, CI (lint + typecheck + tests), Sentry. Script d'import des données Firestore existantes.

### Phase 2 — Catalogue public (1–2 semaines)

Pages produit en ISR avec métadonnées Open Graph et données structurées `schema.org/Product`. Recherche PostgreSQL plein texte. Pipeline images avec compression. Sitemap. **Livrable mesurable : les fiches produit deviennent indexables.**

### Phase 3 — Tunnel d'achat (2–3 semaines)

Panier, calcul des prix côté serveur, création de commande transactionnelle avec décrémentation du stock, intégration PayDunya ou CinetPay, webhooks signés, notifications SMS et email. **Tests Playwright de bout en bout obligatoires sur cette phase.**

### Phase 4 — Espaces vendeur et admin (2–3 semaines)

Tableau de bord vendeur avec agrégats SQL, CRUD produits, gestion des commandes, back-office admin, vérification des vendeurs, journal d'audit, modération.

### Phase 5 — Reversements et conformité (1–2 semaines)

Soldes vendeurs, commission de plateforme, processus de payout, remboursements, CGV et politique de confidentialité rédigées, conformité CDP.

### Phase 6 — Finitions (1 semaine)

PWA réelle, bilingue français/wolof, budget de performance sur mobile bas de gamme, domaine `senegalmarket.sn`.

**Total estimé : 9 à 14 semaines** pour une personne à temps plein. Les phases 3 et 5 concentrent le risque : c'est là que circule l'argent.

---

## 8. Décisions à valider avant de démarrer

1. **Migration Next.js/PostgreSQL, ou restructuration sur Firebase ?** Ma recommandation est la migration, principalement pour le référencement et l'intégrité transactionnelle (§5.2). La restructuration Firebase reste défendable si le budget temps est contraint.
2. **Le site actuel a-t-il des utilisateurs réels et des commandes réelles ?** Cela détermine si la Phase 0 est urgente et si un import de données est nécessaire.
3. **Prestataire de paiement** — PayDunya ou CinetPay ? Le choix dépend des taux négociés et du délai d'obtention du compte marchand. **À initier dès maintenant : la validation d'un compte marchand prend souvent plusieurs semaines et constitue le chemin critique du projet.**
4. **Modèle économique** — commission par transaction, abonnement vendeur, ou mixte ? Cela conditionne le schéma des payouts.
5. **Wolof en version 1 ou plus tard ?** Le coût est faible si l'internationalisation est prévue dès la Phase 1, élevé si elle est ajoutée après.
