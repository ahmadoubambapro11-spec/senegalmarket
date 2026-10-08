import { test, expect } from '@playwright/test';
import { loginAs } from './helpers';

/**
 * Un panier mono-vendeur donne une seule commande, donc `checkoutAction`
 * redirige directement vers `/paiement/[reference]` (voir
 * `src/lib/orders/actions.ts`), qui crée la facture PayDunya et redirige
 * vers le checkout hébergé. Le test vérifie que cette redirection réelle a
 * bien lieu, sans aller jusqu'à remplir le formulaire de paiement sandbox
 * (couvert par les tests manuels documentés dans docs/ROADMAP.md).
 */
test('parcours achat : produit → panier → commande → redirection paiement', async ({ page }) => {
  await loginAs(page, 'acheteur@test.local', 'password1234');

  await page.goto('/produits/clavier-sans-fil');
  await expect(page.getByRole('heading', { name: 'Clavier Sans fil' })).toBeVisible();

  await page.getByRole('button', { name: 'Ajouter au panier' }).click();
  await expect(page).toHaveURL('/panier');
  await expect(page.getByText('Clavier Sans fil')).toBeVisible();

  await page.getByRole('link', { name: 'Passer commande' }).click();
  await expect(page).toHaveURL('/commande');

  await page.getByLabel('Téléphone').fill('770000000');
  await page.locator('select[name^="zone_"]').first().selectOption({ index: 0 });
  await page.getByRole('button', { name: 'Confirmer la commande' }).click();

  await expect(page).toHaveURL(/paydunya\.com/, { timeout: 20_000 });

  // La commande existe bien côté acheteur, en attente de paiement.
  await page.goto('/commandes');
  await expect(page.getByRole('link', { name: 'Payer' }).first()).toBeVisible();
});
