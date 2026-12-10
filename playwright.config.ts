import { defineConfig, devices } from "@playwright/test";

// Testes de ponta a ponta: o app no navegador (backend em memória, sem dados de
// exemplo), com cliques e teclado de verdade. O que depende do Windows (bandeja,
// janelas, notificações) é testado manualmente: ver docs/LANCAMENTO.md.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:1430",
    trace: "off",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1100, height: 760 } },
    },
  ],
  webServer: {
    command: "npx vite --mode e2e --port 1430 --strictPort",
    url: "http://localhost:1430",
    reuseExistingServer: !process.env.CI,
  },
});
