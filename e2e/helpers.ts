import { expect, type Page } from '@playwright/test';

/** Connexion via l'UI réelle (formulaire client Better Auth) — pas de contournement par cookie. */
export async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/connexion');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  // Le header affiche « Déconnexion » une fois la session client hydratée —
  // marqueur fiable de connexion réussie, indépendant de la page d'arrivée.
  await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible();
}

/** PNG 1×1 minimal — suffisant pour satisfaire la validation "au moins une image". */
export const TEST_IMAGE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
