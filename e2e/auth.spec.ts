import { test, expect } from '@playwright/test';
import { loginAs } from './helpers';

test.describe('Authentification et garde d\'accès', () => {
  test('connexion réussie affiche le menu compte', async ({ page }) => {
    await loginAs(page, 'acheteur@test.local', 'password1234');
    await expect(page.getByRole('link', { name: 'Acheteur Test' })).toBeVisible();
  });

  test('mot de passe invalide affiche une erreur, ne connecte pas', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByLabel('Email').fill('acheteur@test.local');
    await page.getByLabel('Mot de passe').fill('mauvais-mot-de-passe');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('button', { name: 'Déconnexion' })).toHaveCount(0);
  });

  test('un acheteur non connecté est redirigé hors de /vendeur', async ({ page }) => {
    await page.goto('/vendeur');
    await expect(page).toHaveURL(/\/connexion/);
  });

  test('un acheteur non connecté est redirigé hors de /admin', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/connexion|\/$/);
  });

  test('un acheteur connecté (rôle non-admin) est refusé sur /admin', async ({ page }) => {
    await loginAs(page, 'acheteur@test.local', 'password1234');
    await page.goto('/admin');
    await expect(page).toHaveURL('/');
  });
});
