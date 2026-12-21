import { defineConfig, devices } from '@playwright/test'

const isCI = !!process.env.CI
const PORT = 5174
const BASE_URL = `http://localhost:${PORT}`

/**
 * E2E happy paths run against the Vite dev server in mock mode (MSW fixture data).
 * A dedicated port keeps Playwright away from a normal (non-mock) dev server on 5173, and the server
 * is never reused: another process on 5174 (once another project's dev server) would otherwise be
 * tested instead of this app in mock mode. `--strictPort` makes a taken port fail fast.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  /*
   * Per-project split by tag: a test (or describe) tagged `@mobile` runs only on the mobile project,
   * one tagged `@desktop` only on the desktop project, and an untagged test runs on both. Playwright
   * matches `grepInvert` against "<project> <file> <describe> <title> <tags>", so the patterns need
   * the leading `@` (plain "mobile"/"desktop" in a project or describe name never matches).
   */
  projects: [
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      grepInvert: /@desktop\b/,
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      grepInvert: /@mobile\b/,
    },
  ],
  webServer: {
    // `--bypass-lock`: Vite 8.4+ refuses to start a second dev process with the same root, config and
    // mode (e.g. a `pnpm dev` already open on 5173). The E2E server is a separate, short-lived
    // instance on its own port, so it must start alongside it. pnpm appends the flags to `vite`.
    command: `pnpm dev --port ${PORT} --strictPort --bypass-lock`,
    url: BASE_URL,
    env: { VITE_USE_MOCKS: 'true' },
    reuseExistingServer: false,
  },
})
