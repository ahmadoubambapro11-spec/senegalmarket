import { eq } from 'drizzle-orm';
import { db, schema } from './index';
import { auth } from '../auth';

/**
 * Jeu de données de démonstration pour la phase 2 (catalogue public).
 * Insère directement en base, en dehors de Better Auth : ce sont des comptes
 * de démo, pas des inscriptions réelles.
 */

// Comptes de test avec un vrai mot de passe (créés via l'API Better Auth,
// donc correctement hashés) — contrairement aux vendeurs ci-dessous, qui
// n'ont pas de ligne `account` et ne peuvent donc pas se connecter.
const testAccounts = [
  { name: 'Acheteur Test', email: 'acheteur@test.local', password: 'password1234' },
] as const;

const sellers = [
  {
    id: 'seed-seller-teranga',
    name: 'Aïssatou Diop',
    shopName: 'Teranga Style',
    shopSlug: 'teranga-style',
    phone: '+221771234501',
    whatsapp: '+221771234501',
  },
  {
    id: 'seed-seller-dakartech',
    name: 'Moussa Ndiaye',
    shopName: 'Dakar Tech',
    shopSlug: 'dakar-tech',
    phone: '+221771234502',
    whatsapp: '+221771234502',
  },
  {
    id: 'seed-seller-saveurs',
    name: 'Fatou Sarr',
    shopName: 'Saveurs du Sénégal',
    shopSlug: 'saveurs-du-senegal',
    phone: '+221771234503',
    whatsapp: '+221771234503',
  },
] as const;

const products = [
  {
    seller: 'seed-seller-teranga',
    slug: 'boubou-wax-brode-femme',
    name: 'Boubou wax brodé femme',
    category: 'mode',
    priceXof: 25_000,
    stock: 14,
    description: "Boubou en tissu wax, broderies faites main, coupe ample. Tailles S à XL.",
  },
  {
    seller: 'seed-seller-teranga',
    slug: 'sac-a-main-cuir-artisanal',
    name: 'Sac à main en cuir artisanal',
    category: 'mode',
    priceXof: 18_500,
    stock: 9,
    description: 'Sac en cuir véritable, tannage artisanal, doublure intérieure zippée.',
  },
  {
    seller: 'seed-seller-teranga',
    slug: 'sandales-cuir-homme',
    name: 'Sandales en cuir homme',
    category: 'mode',
    priceXof: 12_000,
    stock: 20,
    description: 'Sandales en cuir tressé, semelle en caoutchouc, pointures 40 à 45.',
  },
  {
    seller: 'seed-seller-dakartech',
    slug: 'smartphone-android-128go',
    name: 'Smartphone Android 128 Go',
    category: 'telephonie',
    priceXof: 145_000,
    stock: 7,
    description: 'Écran 6.5", double SIM, 128 Go de stockage, 6 Go de RAM, batterie 5000 mAh.',
  },
  {
    seller: 'seed-seller-dakartech',
    slug: 'ecouteurs-bluetooth-sans-fil',
    name: 'Écouteurs Bluetooth sans fil',
    category: 'telephonie',
    priceXof: 9_500,
    stock: 35,
    description: "Autonomie 20h avec boîtier de charge, réduction de bruit passive.",
  },
  {
    seller: 'seed-seller-dakartech',
    slug: 'chargeur-solaire-portable',
    name: 'Chargeur solaire portable',
    category: 'electronique',
    priceXof: 15_000,
    stock: 18,
    description: 'Batterie externe 20000 mAh avec panneau solaire, idéale pour les coupures de courant.',
  },
  {
    seller: 'seed-seller-dakartech',
    slug: 'enceinte-bluetooth-portable',
    name: 'Enceinte Bluetooth portable',
    category: 'electronique',
    priceXof: 21_000,
    stock: 11,
    description: 'Étanche IPX6, autonomie 12h, port USB-C.',
  },
  {
    seller: 'seed-seller-saveurs',
    slug: 'cafe-touba-moulu-500g',
    name: 'Café Touba moulu 500g',
    category: 'alimentation',
    priceXof: 3_000,
    stock: 60,
    description: 'Café artisanal moulu, torréfié avec épices selon la tradition mouride.',
  },
  {
    seller: 'seed-seller-saveurs',
    slug: 'huile-arachide-1l',
    name: "Huile d'arachide 1L",
    category: 'alimentation',
    priceXof: 1_800,
    stock: 80,
    description: "Huile d'arachide pressée à froid, produite localement.",
  },
  {
    seller: 'seed-seller-saveurs',
    slug: 'baobab-jus-concentre',
    name: 'Jus de baobab concentré',
    category: 'alimentation',
    priceXof: 2_200,
    stock: 40,
    description: 'Concentré de pulpe de baobab (bouye), riche en vitamine C, 500ml.',
  },
  {
    seller: 'seed-seller-teranga',
    slug: 'set-cuisine-calebasse',
    name: 'Set de calebasses décoratives',
    category: 'maison-jardin',
    priceXof: 8_000,
    stock: 25,
    description: 'Lot de 3 calebasses sculptées à la main, différentes tailles.',
  },
  {
    seller: 'seed-seller-saveurs',
    slug: 'savon-noir-beurre-karite',
    name: 'Savon noir au beurre de karité',
    category: 'beaute-sante',
    priceXof: 2_500,
    stock: 50,
    description: 'Savon noir traditionnel enrichi au beurre de karité, 200g.',
  },
] as const;

async function seed() {
  for (const seller of sellers) {
    await db
      .insert(schema.user)
      .values({
        id: seller.id,
        name: seller.name,
        email: `${seller.id}@seed.senegalmarket.local`,
        emailVerified: true,
        role: 'vendeur',
        phone: seller.phone,
      })
      .onConflictDoNothing({ target: schema.user.id });

    await db
      .insert(schema.sellerProfile)
      .values({
        userId: seller.id,
        shopName: seller.shopName,
        shopSlug: seller.shopSlug,
        whatsapp: seller.whatsapp,
        verifiedAt: new Date(),
      })
      .onConflictDoNothing({ target: schema.sellerProfile.userId });

    await db
      .insert(schema.deliveryZone)
      .values([
        { sellerId: seller.id, zone: 'Dakar', priceXof: 1_500, delay: '24-48h' },
        { sellerId: seller.id, zone: 'Autres régions', priceXof: 3_500, delay: '3-5 jours' },
      ])
      .onConflictDoNothing();
  }

  for (const p of products) {
    const [inserted] = await db
      .insert(schema.product)
      .values({
        sellerId: p.seller,
        slug: p.slug,
        name: p.name,
        description: p.description,
        category: p.category,
        priceXof: p.priceXof,
        stock: p.stock,
        status: 'publie',
      })
      .onConflictDoUpdate({
        target: schema.product.slug,
        set: { stock: p.stock, priceXof: p.priceXof, description: p.description },
      })
      .returning({ id: schema.product.id });

    if (!inserted) continue;

    await db
      .insert(schema.productImage)
      .values([
        { productId: inserted.id, url: `https://picsum.photos/seed/${p.slug}-1/800/800`, position: 0 },
        { productId: inserted.id, url: `https://picsum.photos/seed/${p.slug}-2/800/800`, position: 1 },
      ])
      .onConflictDoNothing();
  }

  for (const account of testAccounts) {
    try {
      await auth.api.signUpEmail({ body: account });
      console.log(`Compte test créé : ${account.email}`);
    } catch {
      console.log(`Compte test déjà existant, ignoré : ${account.email}`);
    }
  }

  // Compte vendeur de test : créé comme un acheteur normal (le rôle est
  // `input: false`, Better Auth ne le laisse jamais fixer à l'inscription),
  // puis promu par une écriture directe en base — exactement le chemin
  // qu'emprunterait une vraie promotion admin.
  const sellerTestEmail = 'vendeur@test.local';
  let sellerUserId: string;
  try {
    const result = await auth.api.signUpEmail({
      body: { name: 'Vendeur Test', email: sellerTestEmail, password: 'password1234' },
    });
    sellerUserId = result.user.id;
    console.log(`Compte vendeur test créé : ${sellerTestEmail}`);
  } catch {
    const [existing] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, sellerTestEmail));
    if (!existing) throw new Error('Impossible de créer ou retrouver le compte vendeur test.');
    sellerUserId = existing.id;
    console.log(`Compte vendeur test déjà existant, ignoré : ${sellerTestEmail}`);
  }

  await db.update(schema.user).set({ role: 'vendeur' }).where(eq(schema.user.id, sellerUserId));

  await db
    .insert(schema.sellerProfile)
    .values({
      userId: sellerUserId,
      shopName: 'Boutique Test',
      shopSlug: 'boutique-test',
      verifiedAt: new Date(),
    })
    .onConflictDoNothing({ target: schema.sellerProfile.userId });

  await db
    .insert(schema.deliveryZone)
    .values([
      { sellerId: sellerUserId, zone: 'Dakar', priceXof: 1_500, delay: '24-48h' },
      { sellerId: sellerUserId, zone: 'Autres régions', priceXof: 3_500, delay: '3-5 jours' },
    ])
    .onConflictDoNothing();

  // Compte vendeur particulier de test — même chemin de promotion, mais
  // `sellerType: 'particulier'` : pas de badge Vérifié possible, la
  // « boutique » est juste son propre nom (voir `becomeSellerAction`).
  const particulierTestEmail = 'particulier@test.local';
  let particulierUserId: string;
  try {
    const result = await auth.api.signUpEmail({
      body: { name: 'Khady Sow', email: particulierTestEmail, password: 'password1234' },
    });
    particulierUserId = result.user.id;
    console.log(`Compte particulier test créé : ${particulierTestEmail}`);
  } catch {
    const [existing] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, particulierTestEmail));
    if (!existing) throw new Error('Impossible de créer ou retrouver le compte particulier test.');
    particulierUserId = existing.id;
    console.log(`Compte particulier test déjà existant, ignoré : ${particulierTestEmail}`);
  }

  await db.update(schema.user).set({ role: 'vendeur' }).where(eq(schema.user.id, particulierUserId));

  await db
    .insert(schema.sellerProfile)
    .values({
      userId: particulierUserId,
      shopName: 'Khady Sow',
      shopSlug: 'khady-sow',
      sellerType: 'particulier',
    })
    .onConflictDoNothing({ target: schema.sellerProfile.userId });

  await db
    .insert(schema.deliveryZone)
    .values([
      { sellerId: particulierUserId, zone: 'Dakar', priceXof: 1_000, delay: '24-48h' },
      { sellerId: particulierUserId, zone: 'Autres régions', priceXof: 2_500, delay: '3-5 jours' },
    ])
    .onConflictDoNothing();

  const particulierProducts = [
    {
      slug: 'robe-soiree-portee-une-fois',
      name: 'Robe de soirée — portée une seule fois',
      category: 'mode',
      priceXof: 15_000,
      stock: 1,
      description: 'Achetée pour un mariage, jamais reportée depuis. Taille M, comme neuve.',
    },
    {
      slug: 'iphone-11-occasion-64go',
      name: 'iPhone 11 occasion 64 Go',
      category: 'telephonie',
      priceXof: 130_000,
      stock: 1,
      description: "Batterie à 84%, quelques micro-rayures sur la tranche, écran impeccable. Vendu avec chargeur.",
    },
    {
      slug: 'velo-vtt-enfant-occasion',
      name: 'Vélo VTT enfant — occasion',
      category: 'maison-jardin',
      priceXof: 22_000,
      stock: 1,
      description: 'Mon fils a grandi, le vélo est encore en bon état. Roues 20 pouces, freins révisés.',
    },
  ] as const;

  for (const p of particulierProducts) {
    const [inserted] = await db
      .insert(schema.product)
      .values({
        sellerId: particulierUserId,
        slug: p.slug,
        name: p.name,
        description: p.description,
        category: p.category,
        priceXof: p.priceXof,
        stock: p.stock,
        status: 'publie',
      })
      .onConflictDoUpdate({
        target: schema.product.slug,
        set: { stock: p.stock, priceXof: p.priceXof, description: p.description },
      })
      .returning({ id: schema.product.id });

    if (!inserted) continue;

    await db
      .insert(schema.productImage)
      .values([{ productId: inserted.id, url: `https://picsum.photos/seed/${p.slug}/800/800`, position: 0 }])
      .onConflictDoNothing();
  }

  // Compte admin de test : même chemin de promotion que le vendeur ci-dessus.
  const adminTestEmail = 'admin@test.local';
  let adminUserId: string;
  try {
    const result = await auth.api.signUpEmail({
      body: { name: 'Admin Test', email: adminTestEmail, password: 'password1234' },
    });
    adminUserId = result.user.id;
    console.log(`Compte admin test créé : ${adminTestEmail}`);
  } catch {
    const [existing] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, adminTestEmail));
    if (!existing) throw new Error('Impossible de créer ou retrouver le compte admin test.');
    adminUserId = existing.id;
    console.log(`Compte admin test déjà existant, ignoré : ${adminTestEmail}`);
  }

  await db.update(schema.user).set({ role: 'admin' }).where(eq(schema.user.id, adminUserId));

  console.log(`Seed terminé : ${sellers.length} vendeurs, ${products.length} produits.`);
}

seed()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
