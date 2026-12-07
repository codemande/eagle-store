import { defineConfig, devices } from "@playwright/test";

// Browser smoke test: `npm run e2e` (first time: `npx playwright install chromium`).
// Starts the real API on an in-memory database (server/tests/e2e-server.js)
// and the Vite dev server on spare ports, so your own dev servers can keep running.
const API_PORT = 4101;
const CLIENT_PORT = 5174;
const CLIENT_URL = `http://localhost:${CLIENT_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: CLIENT_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run e2e:server",
      cwd: "../server",
      url: `http://localhost:${API_PORT}/api/v1/healthcheck`,
      env: { E2E_API_PORT: String(API_PORT), E2E_CLIENT_URL: CLIENT_URL },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npx vite --port ${CLIENT_PORT} --strictPort`,
      url: CLIENT_URL,
      env: { VITE_API_URL: `http://localhost:${API_PORT}`, VITE_USE_API_PROXY: "false" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
