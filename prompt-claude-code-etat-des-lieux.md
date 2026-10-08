# Prompt à coller dans Claude Code

Copie-colle ce prompt en début de session pour remettre Claude Code au courant de l'état du projet avant de continuer.

---

Avant de coder quoi que ce soit, prends connaissance de l'état actuel du projet senegalmarket. Voici où on en est :

## Ce qui est construit et fonctionnel

**Catalogue public** : accueil, pages catégorie, fiches produit (ISR, SEO, JSON-LD Product), recherche plein texte avec tri (prix croissant/décroissant, mieux notés) et filtres prix/catégorie, sitemap et robots.txt générés dynamiquement depuis la base, zones de livraison, avis clients, contact vendeur (WhatsApp/téléphone), négociation de prix sur la fiche produit, catégories administrables.

**Achat & paiement** : panier, checkout multi-vendeur, création de commande transactionnelle (stock décrémenté ou rien), paiement PayDunya intégré et testé contre l'API sandbox réelle (facturation + confirmation), webhook de paiement avec vérification de signature et reconfirmation systématique, suivi de commande acheteur (5 statuts), dépôt d'avis après livraison, workflow de remboursement complet (demande → approbation vendeur/admin → exécution admin).

**Espace vendeur** : dashboard (produits, vues, commandes, CA brut et net, note moyenne, alertes stock bas), CRUD produits avec upload d'images/caractéristiques/zones de livraison, gestion des commandes et des remboursements, analytiques (top produits, CA par catégorie, vues), demande de badge Vendeur Vérifié.

**Espace admin** : vue globale, gestion des utilisateurs (filtres, validation vérification, suspension protégée), gestion produits et catégories (CRUD avec contrainte en base), commandes (lecture seule), remboursements (validation finale), statistiques globales, export CSV (commandes, utilisateurs), journal d'audit (11 actions tracées sur les 3 rôles).

**Sécurité & infra** : auth (connexion/inscription), rôles serveur-only, rate limiting (recherche, avis). Comptes de test pour les 3 rôles disponibles (acheteur@test.local, vendeur@test.local, admin@test.local, mdp password1234).

**Note importante** : le remboursement PayDunya est un workflow complet côté appli, mais le virement réel au client reste manuel — PayDunya n'expose pas d'API de remboursement vérifiée, donc rien n'automatise ce dernier pas. Assure-toi que ça reste visible et explicite pour l'admin dans l'interface (pas juste documenté quelque part).

## Ce qui n'est PAS encore construit

- Notifications SMS/WhatsApp/email automatiques sur changement de statut de commande
- File de modération des nouveaux produits — ils passent actuellement directement en publié, ce qui est un vrai risque avant un lancement public
- Tests Playwright de bout en bout (la logique critique a été vérifiée par scripts ad hoc, pas par une suite durable)
- Politique de retour/annulation configurable par produit
- Phase 5 : payouts vendeur, balance XOF, conformité loi 2008-12 (protection des données personnelles au Sénégal)
- Phase 6 : PWA, bilingue wolof, messagerie interne acheteur↔vendeur, Sentry/logs

## Décisions externes non tranchées (à ne pas essayer de deviner ou de coder autour)

| Sujet | Bloque | Statut |
|---|---|---|
| Hébergement (Vercel / Railway) | Déploiement public | Pas encore tranché |
| Base PostgreSQL en production | Déploiement public | Pas provisionnée |
| Prestataire notifications SMS/WhatsApp | Notifications automatiques | Reporté |
| Service de stockage images (Vercel Blob/Cloudinary) | Upload en prod | Stockage local temporaire en attendant |
| Domaine senegalmarket.sn | Phase 6 | — |
| Rédaction CGV / mentions légales | Phase 5 | — |

Le détail phase par phase est dans `docs/ROADMAP.md` — lis-le si besoin de plus de contexte avant de proposer quoi que ce soit.

## Ce que je veux que tu fasses maintenant

Priorité immédiate : **la file de modération des nouveaux produits**, parce que c'est le risque le plus important avant un lancement public. Propose-moi d'abord le schéma de données (statut du produit : en attente / publié / rejeté) et le flow (vendeur soumet → admin valide/rejette → notification vendeur) avant d'implémenter. Respecte les conventions déjà en place dans le repo (structure des modèles, style de code, gestion des rôles serveur-only).
