# 🇸🇳 Senegal Market — Marketplace du Sénégal

> La marketplace e-commerce complète du Sénégal — achetez et vendez facilement, en toute sécurité.

![Version](https://img.shields.io/badge/version-1.0.0-orange)
![Firebase](https://img.shields.io/badge/Firebase-Blaze-orange?logo=firebase)
![HTML](https://img.shields.io/badge/HTML-Single%20File-blue)
![Status](https://img.shields.io/badge/status-En%20développement-yellow)

---

## 🌐 Site en ligne

**URL de production :** [https://shopall-378fa.web.app](https://shopall-378fa.web.app)

**Firebase Console :** [https://console.firebase.google.com/project/shopall-378fa](https://console.firebase.google.com/project/shopall-378fa)

---

## 📋 Description du projet

**Senegal Market** est une marketplace e-commerce complète développée en HTML/CSS/JavaScript pur, connectée à Firebase (Google). Elle permet à des vendeurs sénégalais de mettre en ligne leurs produits, et à des acheteurs de les commander en ligne avec paiement mobile money ou carte bancaire.

---

## ✨ Fonctionnalités

### 🌍 Page publique (visiteurs)
- Parcourir tous les produits sans créer de compte
- Recherche et filtres par catégorie, prix, note
- Affichage des prix, avis, délais de livraison
- Invitation à créer un compte pour commander ou contacter

### 🛍️ Espace Acheteur
- Inscription / Connexion sécurisée (Firebase Auth)
- Panier d'achat avec gestion des quantités
- Sélection de la zone de livraison avec frais automatiques
- Paiement via **Wave, Orange Money, Free Money, Mixx By Yas, E-Money, Wizall, PayPal, Visa, Mastercard, Amex**
- Suivi des commandes (En attente → Confirmée → Expédiée → Livrée)
- Système d'avis et de notes (1-5 étoiles)
- Contact direct vendeur (téléphone + WhatsApp)

### 🏪 Espace Vendeur
- Dashboard avec statistiques (produits, vues, commandes, CA, note moyenne)
- Ajout/modification/suppression de produits
- Upload de photos (Firebase Storage)
- Caractéristiques personnalisées des produits
- Zones et frais de livraison configurables
- Gestion des commandes reçues avec mise à jour des statuts
- Tableau de bord analytique (CA par catégorie, top produits, vues)
- Demande de badge "Vendeur Vérifié"

### 🛡️ Espace Administrateur
- Vue complète de tous les utilisateurs (acheteurs, vendeurs)
- Validation des demandes de vérification des vendeurs
- Suspension de comptes
- Gestion de tous les produits et commandes
- Statistiques globales de la plateforme

### ⚙️ Fonctionnalités techniques
- PWA (Progressive Web App) — installable sur mobile
- Pages légales (CGV, Politique de confidentialité, Mentions légales)
- Service client WhatsApp Business flottant
- Design responsive (mobile + desktop)
- Animations et transitions fluides

---

## 🏗️ Architecture technique

```
senegalmarket/
├── index.html          # Application complète (single-file)
├── public/
│   └── index.html      # Déployé sur Firebase Hosting
├── firebase.json       # Configuration Firebase Hosting
├── .firebaserc         # Projet Firebase lié
└── README.md           # Ce fichier
```

### Stack technique
| Technologie | Usage |
|-------------|-------|
| HTML/CSS/JS | Front-end (single file) |
| Firebase Auth | Authentification utilisateurs |
| Cloud Firestore | Base de données NoSQL |
| Firebase Storage | Stockage photos produits |
| Firebase Hosting | Hébergement web |

### Collections Firestore
| Collection | Description |
|------------|-------------|
| `users` | Profils utilisateurs (rôle, coordonnées, boutique) |
| `products` | Produits avec photos, prix, zones de livraison |
| `orders` | Commandes avec statut et historique |
| `reviews` | Avis et notes des produits |

---

## 🚀 Installation et déploiement

### Prérequis
- [Node.js](https://nodejs.org) (LTS)
- Compte [Firebase](https://firebase.google.com) (projet `shopall-378fa`)

### Installation locale
```bash
# Cloner le repo
git clone https://github.com/VOTRE_USERNAME/senegalmarket.git
cd senegalmarket

# Installer Firebase CLI
npm install -g firebase-tools

# Se connecter à Firebase
firebase login
```

### Modifier et redéployer
```bash
# 1. Modifier index.html
# 2. Copier dans public/
copy index.html public\index.html    # Windows
cp index.html public/index.html      # Mac/Linux

# 3. Déployer
firebase deploy
```

---

## 🔐 Règles de sécurité Firestore

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Produits — lecture publique
    match /products/{productId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    // Avis — lecture publique
    match /reviews/{reviewId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    // Utilisateurs — propriétaire ou admin
    match /users/{userId} {
      allow read, write: if request.auth != null && 
        (request.auth.uid == userId || 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
      allow create: if request.auth != null;
    }
    // Commandes — authentifié
    match /orders/{orderId} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

## 👤 Créer un compte Administrateur

1. Créer un compte normal sur le site
2. Aller sur [Firebase Console → Firestore](https://console.firebase.google.com/project/shopall-378fa/firestore)
3. Collection `users` → trouver votre utilisateur
4. Modifier le champ `role` : `acheteur` → `admin`
5. Se déconnecter et reconnecter → dashboard Admin s'affiche

---

## 💳 Moyens de paiement

| Service | Type | Statut |
|---------|------|--------|
| Wave | Mobile Money 🇸🇳 | Simulé (à intégrer CinetPay) |
| Orange Money | Mobile Money 🇸🇳 | Simulé |
| Free Money | Mobile Money 🇸🇳 | Simulé |
| Mixx By Yas | Mobile Money 🇸🇳 | Simulé |
| E-Money | Mobile Money 🇸🇳 | Simulé |
| Wizall | Mobile Money 🇸🇳 | Simulé |
| PayPal | International | Simulé (à intégrer Stripe) |
| Visa / Mastercard / Amex | Carte bancaire | Simulé (à intégrer Stripe) |

> ⚠️ Les paiements sont actuellement **simulés**. Pour activer les vrais paiements, intégrer **[CinetPay](https://cinetpay.com)** (Mobile Money SN) et **[Stripe](https://stripe.com)** (cartes/PayPal).

---

## 🗺️ Roadmap

### Phase actuelle ✅
- [x] Front-end complet (public, acheteur, vendeur, admin)
- [x] Firebase Auth + Firestore + Storage
- [x] Système de commandes et livraison
- [x] Avis et notes
- [x] Dashboard analytique
- [x] PWA
- [x] Déploiement Firebase Hosting

### Prochaines étapes 🔄
- [ ] Intégration CinetPay (vrais paiements Mobile Money)
- [ ] Intégration Stripe (carte / PayPal)
- [ ] Notifications SMS/email (commandes)
- [ ] Nom de domaine personnalisé (senegalmarket.sn)
- [ ] Application mobile (React Native)

---

## 🤝 Contribuer

1. **Forker** le projet
2. Créer une branche : `git checkout -b feature/ma-fonctionnalite`
3. Committer : `git commit -m 'Ajout: ma fonctionnalité'`
4. Pusher : `git push origin feature/ma-fonctionnalite`
5. Ouvrir une **Pull Request**

### Convention de commits
```
Ajout: nouvelle fonctionnalité
Fix: correction de bug
Style: changement CSS/design
Config: modification Firebase/config
```

---

## 📞 Contact

- **Email :** contact@senegalmarket.sn
- **WhatsApp :** +221 77 000 00 00
- **Site :** [shopall-378fa.web.app](https://shopall-378fa.web.app)

---

## 📄 Licence

MIT — Libre d'utilisation et de modification.

---

*Développé avec ❤️ pour le Sénégal 🇸🇳*
