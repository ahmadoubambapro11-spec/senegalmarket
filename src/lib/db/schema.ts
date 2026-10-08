import { sql } from 'drizzle-orm';
import {
  boolean,
  customType,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** Colonne `tsvector` — pas de type dédié dans drizzle-orm/pg-core. */
const tsvector = customType<{ data: string }>({
  dataType() {
    return 'tsvector';
  },
});

/**
 * Toutes les sommes sont des ENTIERS en francs CFA (`_xof`).
 * Le XOF n'a pas de subdivision en usage : aucun flottant ne touche l'argent.
 */

// ─────────────────────────── Énumérations ───────────────────────────

export const userRole = pgEnum('user_role', ['acheteur', 'vendeur', 'admin']);

export const productStatus = pgEnum('product_status', [
  'brouillon',
  'en_attente_moderation',
  'publie',
  'rejete',
  'archive',
]);

export const orderStatus = pgEnum('order_status', [
  'en_attente',
  'confirmee',
  'expediee',
  'livree',
  'annulee',
]);

export const paymentStatus = pgEnum('payment_status', [
  'initie',
  'en_cours',
  'reussi',
  'echoue',
  'rembourse',
]);

export const payoutStatus = pgEnum('payout_status', ['a_verser', 'en_cours', 'verse', 'echoue']);

// Boutique (activité commerciale régulière) ou particulier (vend
// ponctuellement des articles personnels, façon Vinted) — voir `sellerProfile`.
export const sellerType = pgEnum('seller_type', ['professionnel', 'particulier']);

export const locale = pgEnum('locale', ['fr', 'wo']);

// ─────────────────────── Authentification ───────────────────────
// Tables attendues par Better Auth, enrichies des champs métier.

export const user = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),

    // Champs métier. `role` n'est JAMAIS écrit depuis le client :
    // seule une action serveur privilégiée peut le modifier.
    role: userRole('role').notNull().default('acheteur'),
    phone: text('phone'),
    locale: locale('locale').notNull().default('fr'),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('user_role_idx').on(t.role)],
);

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ──────────────────────────── Vendeurs ────────────────────────────

export const sellerProfile = pgTable('seller_profile', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  shopName: text('shop_name').notNull(),
  shopSlug: text('shop_slug').notNull().unique(),
  description: text('description'),
  whatsapp: text('whatsapp'),

  // Différencie une boutique d'un particulier qui revend ses affaires — les
  // particuliers n'ont pas accès au badge « Vendeur Vérifié » (signal de
  // confiance pensé pour une activité commerciale, pas un vendeur occasionnel).
  sellerType: sellerType('seller_type').notNull().default('professionnel'),

  // Vérification : demandée par le vendeur, accordée par un admin uniquement.
  verificationRequestedAt: timestamp('verification_requested_at', { withTimezone: true }),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),

  // Solde dû au vendeur, en attente de reversement.
  balanceXof: integer('balance_xof').notNull().default(0),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ──────────────────────────── Catalogue ────────────────────────────

/**
 * Administrable depuis `/admin/categories` — la liste n'est plus codée en
 * dur dans `catalog/categories.ts`. `position` pilote l'ordre d'affichage
 * (réorganisation par l'admin, pas de tri alphabétique imposé).
 */
export const category = pgTable('category', {
  slug: text('slug').primaryKey(),
  label: text('label').notNull(),
  position: integer('position').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const product = pgTable(
  'product',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: text('seller_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull(),
    // Facultatif — pas de valeur par défaut imposée à la plateforme, chaque
    // vendeur peut avoir des conditions différentes (produit électronique vs
    // périssable, par ex.). `null` affiche la mention générique côté acheteur.
    returnPolicy: text('return_policy'),
    // onDelete 'restrict' : impossible de supprimer une catégorie encore
    // utilisée par un produit — l'admin doit d'abord reclasser les produits.
    category: text('category')
      .notNull()
      .references(() => category.slug, { onDelete: 'restrict' }),
    priceXof: integer('price_xof').notNull(),
    priceNegotiable: boolean('price_negotiable').notNull().default(false),
    stock: integer('stock').notNull().default(0),
    status: productStatus('status').notNull().default('brouillon'),
    // Motif de rejet admin, visible par le vendeur — sinon un rejet sans
    // explication ne dit pas au vendeur quoi corriger avant de resoumettre.
    moderationNote: text('moderation_note'),
    views: integer('views').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),

    // Colonne générée et stockée par Postgres — jamais écrite depuis Drizzle,
    // recalculée automatiquement à chaque modification de name/description.
    searchVector: tsvector('search_vector').generatedAlwaysAs(
      sql`to_tsvector('french', name || ' ' || coalesce(description, ''))`,
    ),
  },
  (t) => [
    index('product_seller_idx').on(t.sellerId),
    index('product_category_idx').on(t.category),
    index('product_status_idx').on(t.status),
    index('product_search_idx').using('gin', t.searchVector),
  ],
);

export const productImage = pgTable(
  'product_image',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    position: integer('position').notNull().default(0),
  },
  (t) => [index('product_image_product_idx').on(t.productId)],
);

export const productAttribute = pgTable(
  'product_attribute',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    value: text('value').notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.label] })],
);

export const deliveryZone = pgTable(
  'delivery_zone',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: text('seller_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    zone: text('zone').notNull(),
    priceXof: integer('price_xof').notNull(),
    delay: text('delay').notNull(),
  },
  (t) => [uniqueIndex('delivery_zone_seller_zone_idx').on(t.sellerId, t.zone)],
);

// ──────────────────────────── Commandes ────────────────────────────

export const order = pgTable(
  'order',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reference: text('reference').notNull().unique(),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    sellerId: text('seller_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    status: orderStatus('status').notNull().default('en_attente'),

    // Montants recalculés côté serveur au moment de la commande.
    // Le client n'a aucun pouvoir de décision dessus.
    subtotalXof: integer('subtotal_xof').notNull(),
    deliveryFeeXof: integer('delivery_fee_xof').notNull(),
    totalXof: integer('total_xof').notNull(),
    commissionXof: integer('commission_xof').notNull(),

    deliveryZone: text('delivery_zone').notNull(),
    deliveryDelay: text('delivery_delay').notNull(),
    deliveryAddress: text('delivery_address'),
    buyerPhone: text('buyer_phone').notNull(),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('order_buyer_idx').on(t.buyerId),
    index('order_seller_idx').on(t.sellerId),
    index('order_status_idx').on(t.status),
  ],
);

export const orderItem = pgTable(
  'order_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => order.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => product.id, { onDelete: 'set null' }),

    // Instantané au moment de l'achat : une commande passée ne change pas
    // parce que le vendeur a modifié son prix ou son libellé depuis.
    nameSnapshot: text('name_snapshot').notNull(),
    unitPriceXofSnapshot: integer('unit_price_xof_snapshot').notNull(),
    qty: integer('qty').notNull(),
  },
  (t) => [index('order_item_order_idx').on(t.orderId)],
);

// ─────────────────────── Paiements et reversements ───────────────────────

export const payment = pgTable(
  'payment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => order.id, { onDelete: 'restrict' }),
    provider: text('provider').notNull(),
    providerRef: text('provider_ref'),
    method: text('method'),
    status: paymentStatus('status').notNull().default('initie'),
    amountXof: integer('amount_xof').notNull(),
    rawPayload: text('raw_payload'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('payment_order_idx').on(t.orderId),
    uniqueIndex('payment_provider_ref_idx').on(t.provider, t.providerRef),
  ],
);

export const payout = pgTable(
  'payout',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: text('seller_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    amountXof: integer('amount_xof').notNull(),
    status: payoutStatus('status').notNull().default('a_verser'),
    method: text('method'),
    reference: text('reference'),
    executedAt: timestamp('executed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('payout_seller_idx').on(t.sellerId)],
);

// ────────────────────────────── Avis ──────────────────────────────

export const review = pgTable(
  'review',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    authorId: text('author_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    // Un avis exige un achat livré, et un seul avis par article acheté.
    // La contrainte d'unicité rend le faux avis impossible par le schéma,
    // pas seulement par du code applicatif.
    orderItemId: uuid('order_item_id')
      .notNull()
      .unique()
      .references(() => orderItem.id, { onDelete: 'cascade' }),

    rating: integer('rating').notNull(),
    body: text('body'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('review_product_idx').on(t.productId)],
);

// ──────────────────────────── Audit ────────────────────────────

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    metadata: text('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_log_actor_idx').on(t.actorId),
    index('audit_log_target_idx').on(t.targetType, t.targetId),
  ],
);

// ────────────────────────── Rate limiting ──────────────────────────

/**
 * Fenêtre fixe (1 minute) par clé (ex: `recherche:1.2.3.4`), compteur
 * incrémenté par upsert atomique — voir `src/lib/rate-limit.ts`. Stocké en
 * base plutôt qu'en mémoire : reste correct quel que soit le nombre
 * d'instances du serveur (contrairement à un `Map` en mémoire).
 */
export const rateLimitHit = pgTable(
  'rate_limit_hit',
  {
    key: text('key').notNull(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    count: integer('count').notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

// ──────────────────────────── Remboursements ────────────────────────────

export const refundRequestStatus = pgEnum('refund_request_status', [
  'en_attente',
  'approuve',
  'rejete',
  'rembourse',
]);

/**
 * Demande de remboursement : le workflow (demande → approbation) est géré
 * ici, mais le virement réel au client se fait aujourd'hui hors application
 * (PayDunya n'expose pas d'API de remboursement vérifiée pour l'instant —
 * voir docs/ROADMAP.md). `status = 'rembourse'` est marqué manuellement une
 * fois le virement confirmé.
 */
export const refundRequest = pgTable(
  'refund_request',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => order.id, { onDelete: 'cascade' }),
    requestedBy: text('requested_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    status: refundRequestStatus('status').notNull().default('en_attente'),
    handledBy: text('handled_by').references(() => user.id, { onDelete: 'set null' }),
    handledAt: timestamp('handled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('refund_request_order_idx').on(t.orderId),
    index('refund_request_status_idx').on(t.status),
  ],
);

// ──────────────────────────── Notifications ────────────────────────────

export const smsNotificationType = pgEnum('sms_notification_type', [
  'commande_confirmee',
  'commande_expediee',
  'commande_livree',
]);

export const smsNotificationStatus = pgEnum('sms_notification_status', [
  'en_attente', // ligne réservée par la contrainte unique, appel Orange pas encore fait
  'envoye', // accepté par Orange (ou simulé en mode dry-run)
  'livre', // confirmé par le DLR — inutilisé tant que le webhook DLR n'est pas branché
  'echoue',
]);

/**
 * Un SMS par (commande, étape) au plus — garanti par la contrainte unique
 * ci-dessous, pas par un `if` applicatif : la ligne est réservée par un
 * `INSERT ... ON CONFLICT DO NOTHING` *avant* l'appel à Orange, donc deux
 * déclenchements concurrents du même changement de statut (ex: webhook
 * PayDunya rejoué) ne peuvent jamais produire un doublon. Voir
 * `src/lib/sms/notify.ts`.
 */
export const smsNotification = pgTable(
  'sms_notification',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => order.id, { onDelete: 'cascade' }),
    type: smsNotificationType('type').notNull(),
    // Instantanés au moment de l'envoi : un changement ultérieur du numéro
    // du client ou du gabarit de message ne doit jamais réécrire l'historique.
    phone: text('phone').notNull(),
    message: text('message').notNull(),
    status: smsNotificationStatus('status').notNull().default('en_attente'),
    providerMessageId: text('provider_message_id'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('sms_notification_order_type_idx').on(t.orderId, t.type),
    index('sms_notification_provider_msg_idx').on(t.providerMessageId),
    index('sms_notification_status_idx').on(t.status),
  ],
);
