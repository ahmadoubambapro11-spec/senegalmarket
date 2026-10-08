import { test, expect } from '@playwright/test';
import { loginAs, TEST_IMAGE_PNG } from './helpers';

test('flux de modération : soumission → invisible → approbation → visible', async ({ browser }) => {
  const productName = `Produit e2e ${Date.now()}`;

  const sellerContext = await browser.newContext();
  const sellerPage = await sellerContext.newPage();
  await loginAs(sellerPage, 'vendeur@test.local', 'password1234');

  await sellerPage.goto('/vendeur/produits/nouveau');
  await sellerPage.getByLabel('Nom *').fill(productName);
  await sellerPage.getByLabel('Prix (FCFA) *').fill('9000');
  await sellerPage
    .getByLabel(/Description \*/)
    .fill('Description de test créée par la suite e2e, largement plus de vingt caractères.');
  await sellerPage.setInputFiles('input[type="file"][name="images"]', {
    name: 'test.png',
    mimeType: 'image/png',
    buffer: TEST_IMAGE_PNG,
  });
  await sellerPage.getByLabel('Statut').selectOption('en_attente_moderation');
  await sellerPage.getByRole('button', { name: 'Créer le produit' }).click();
  await expect(sellerPage).toHaveURL(/\/vendeur\/produits$/);

  // Le catalogue de test accumule des produits d'exécutions précédentes —
  // toujours scoper les assertions de statut à la ligne du produit créé ici,
  // jamais à la page entière (plusieurs lignes peuvent partager le même libellé).
  const productRow = sellerPage.locator('li', { hasText: productName });
  await expect(productRow).toBeVisible();
  await expect(productRow.getByText('En attente de modération')).toBeVisible();

  // Invisible du catalogue public tant que non approuvé. On cible le lien
  // de la fiche produit (rôle "link"), pas n'importe quel texte de la page —
  // « Aucun résultat pour « <nom> » » contient aussi le nom recherché.
  const publicPage = await sellerContext.newPage();
  await publicPage.goto(`/recherche?q=${encodeURIComponent(productName)}`);
  await expect(publicPage.getByRole('link', { name: productName })).toHaveCount(0);

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await loginAs(adminPage, 'admin@test.local', 'password1234');

  await adminPage.goto('/admin/moderation');
  const queueItem = adminPage.locator('li', { hasText: productName });
  await expect(queueItem).toBeVisible();
  await queueItem.getByRole('button', { name: 'Approuver' }).click();
  await expect(adminPage.locator('li', { hasText: productName })).toHaveCount(0);

  // Visible du catalogue public une fois approuvé.
  await publicPage.goto(`/recherche?q=${encodeURIComponent(productName)}`);
  await expect(publicPage.getByRole('link', { name: productName }).first()).toBeVisible();

  await sellerContext.close();
  await adminContext.close();
});

test('flux de modération : rejet avec motif → resoumission', async ({ browser }) => {
  const productName = `Produit e2e rejet ${Date.now()}`;

  const sellerContext = await browser.newContext();
  const sellerPage = await sellerContext.newPage();
  await loginAs(sellerPage, 'vendeur@test.local', 'password1234');

  await sellerPage.goto('/vendeur/produits/nouveau');
  await sellerPage.getByLabel('Nom *').fill(productName);
  await sellerPage.getByLabel('Prix (FCFA) *').fill('7000');
  await sellerPage
    .getByLabel(/Description \*/)
    .fill('Autre description de test créée par la suite e2e, largement plus de vingt caractères.');
  await sellerPage.setInputFiles('input[type="file"][name="images"]', {
    name: 'test.png',
    mimeType: 'image/png',
    buffer: TEST_IMAGE_PNG,
  });
  await sellerPage.getByLabel('Statut').selectOption('en_attente_moderation');
  await sellerPage.getByRole('button', { name: 'Créer le produit' }).click();
  await expect(sellerPage).toHaveURL(/\/vendeur\/produits$/);

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await loginAs(adminPage, 'admin@test.local', 'password1234');
  await adminPage.goto('/admin/moderation');

  const queueItem = adminPage.locator('li', { hasText: productName });
  await queueItem.getByText('Rejeter').click();
  await queueItem.getByPlaceholder('Motif du rejet, visible par le vendeur').fill('Photo trop floue, à refaire.');
  await queueItem.getByRole('button', { name: 'Confirmer le rejet' }).click();
  await expect(adminPage.locator('li', { hasText: productName })).toHaveCount(0);

  // Le vendeur voit le motif et peut resoumettre.
  await sellerPage.goto('/vendeur/produits');
  const productRow = sellerPage.locator('li', { hasText: productName });
  await expect(productRow.getByText('Rejeté')).toBeVisible();
  await productRow.getByRole('link', { name: 'Modifier' }).click();
  await expect(sellerPage).toHaveURL(/\/vendeur\/produits\/[^/]+\/modifier$/);

  await expect(sellerPage.getByText('Photo trop floue, à refaire.')).toBeVisible();
  await sellerPage.getByRole('button', { name: 'Corriger et resoumettre' }).click();
  // Pas de redirection après resoumission (reste sur la page modifier) —
  // attendre que le statut se rafraîchisse plutôt que de supposer une
  // navigation : le bouton disparaît une fois le produit repassé en attente.
  await expect(sellerPage.getByRole('button', { name: 'Corriger et resoumettre' })).toHaveCount(0);

  await adminPage.goto('/admin/moderation');
  await expect(adminPage.locator('li', { hasText: productName })).toBeVisible();

  await sellerContext.close();
  await adminContext.close();
});
