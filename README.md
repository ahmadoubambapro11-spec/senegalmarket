# 🇸🇳 Senegal Market

> La marketplace e-commerce du Sénégal — acheter et vendre en toute sécurité.

**Refonte en cours.** L'application est réécrite depuis zéro. L'audit de la
première version, la stack retenue et le plan de migration sont dans
[`docs/PLAN-REFONTE.md`](docs/PLAN-REFONTE.md).

---

## Stack

| Couche | Choix |
|---|---|
| Framework | Next.js 16 (App Router, RSC) + React 19 + TypeScript |
| Base de données | PostgreSQL + Drizzle ORM |
| Authentification | Better Auth — rôles côté serveur |
| Validation | Zod |
| Styles | Tailwind CSS v4 |
| Tests | Vitest |
| CI | GitHub Actions |

Paiement (phase 3) : PayDunya ou CinetPay pour le mobile money sénégalais
(Wave, Orange Money, Free Money, Wizall) et les cartes.

---

## Démarrer

Prérequis : Node.js 22+ et une base PostgreSQL (Neon, Supabase ou Railway —
choisir une région européenne, la plus proche de Dakar).

```bash
npm install
cp .env.example .env.local   # renseigner DATABASE_URL et BETTER_AUTH_SECRET
npm run db:migrate           # applique les migrations
npm run dev                  # http://localhost:3000
```

Générer un secret d'authentification :

```bash
openssl rand -base64 32
```

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run typecheck` | Vérification des types |
| `npm test` | Tests unitaires |
| `npm run db:generate` | Génère une migration après modification du schéma |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:studio` | Explorateur de base Drizzle |

---

## Structure

```
src/
├─ app/                  # routes Next.js (App Router)
│  └─ api/auth/          # Better Auth
└─ lib/
   ├─ auth.ts            # configuration Better Auth
   ├─ auth-guards.ts     # requireUser / requireSeller / requireAdmin
   ├─ core/              # logique métier pure, testable sans base
   │  ├─ money.ts        # garde-fous sur les montants en FCFA
   │  └─ pricing/        # calcul des totaux — source unique de vérité
   └─ db/
      ├─ schema.ts       # 15 tables
      └─ index.ts        # connexion Drizzle
drizzle/                 # migrations SQL versionnées
legacy/                  # première version (single-file), conservée pour référence
docs/PLAN-REFONTE.md     # audit et plan
```

### Deux règles non négociables

1. **Les montants sont calculés côté serveur, jamais dans le navigateur.**
   Tout passe par `src/lib/core/pricing`, appelé avec des prix relus en base.
   La première version calculait ses totaux côté client et écrivait le
   résultat tel quel : n'importe quel acheteur pouvait fixer son propre prix.

2. **Le rôle d'un utilisateur ne s'écrit jamais depuis le client.**
   `role` et `suspendedAt` sont marqués `input: false` dans la configuration
   Better Auth. Seule une action serveur privilégiée peut les modifier.
   La première version laissait le client choisir son rôle à l'inscription.

Les montants sont des **entiers en FCFA**. Aucun flottant ne touche l'argent.

---

## État d'avancement

- [x] **Phase 1 — Socle** : Next.js, PostgreSQL, schéma, auth, tests, CI
- [ ] **Phase 2 — Catalogue public** : fiches produit en ISR, indexables, recherche plein texte, pipeline images
- [ ] **Phase 3 — Tunnel d'achat** : panier, commande transactionnelle, paiement réel, notifications
- [ ] **Phase 4 — Vendeur et admin** : tableaux de bord, modération, journal d'audit
- [ ] **Phase 5 — Reversements** : soldes vendeurs, commission, remboursements, conformité
- [ ] **Phase 6 — Finitions** : PWA, français/wolof, domaine `senegalmarket.sn`

---

## Licence

MIT.

*Développé avec ❤️ pour le Sénégal 🇸🇳*
