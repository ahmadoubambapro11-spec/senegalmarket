import { defineConfig, devices } from '@playwright/test';

/**
 * Suite e2e sur les parcours critiques (achat, modération, garde d'accès).
 * Nécessite une base de données migrée et seedée (`npm run db:migrate` puis
 * `npm run db:seed`) — les tests se connectent aux comptes de test créés par
 * le seed (`acheteur@test.local`, `vendeur@test.local`, `admin@test.local`,
 * mdp `password1234`), pas à des mocks.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  // Turbopack en mode dev compile chaque route à la première visite ; sur
  // filesystem lent (constaté sous Windows, voir docs/ROADMAP.md), une
  // navigation peut prendre plusieurs secondes. Timeouts généreux plutôt que
  // des échecs intermittents qui n'ont rien à voir avec le code testé.
  expect: { timeout: 15_000 },
  timeout: 45_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        // En CI : build de production déjà fait par le workflow, on ne fait
        // que le démarrer (`next start`) — plus représentatif et évite la
        // compilation Turbopack à la première visite de chaque route que
        // `next dev` referait sinon pour rien à chaque run.
        command: process.env.CI ? 'npm run start' : 'npm run dev',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
