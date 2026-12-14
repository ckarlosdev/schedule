/// <reference types="vitest/config" />
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite'

/** The MSW worker script that `msw init` keeps in `public/` (package.json `msw.workerDirectory`). */
const MSW_WORKER_FILE = 'mockServiceWorker.js'

/**
 * Build-only: removes the MSW worker script, copied from `public/`, from the output of any build that
 * is not in mock mode (design.md Decision 12). A production bundle never starts MSW, because
 * `src/main.tsx` folds the mock check to a constant, so the worker file would only be dead weight.
 */
function dropMockWorkerOutsideMockMode(): Plugin {
  let resolved: ResolvedConfig
  return {
    name: 'schedule-quickview:drop-mock-worker',
    apply: 'build',
    configResolved(config) {
      resolved = config
    },
    async writeBundle() {
      // `config.env` holds the `VITE_*` values for this mode (.env files plus the process environment).
      if (resolved.env.VITE_USE_MOCKS === 'true') {
        return
      }
      await rm(resolve(resolved.root, resolved.build.outDir, MSW_WORKER_FILE), { force: true })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), dropMockWorkerOutsideMockMode()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**'],
    passWithNoTests: true,
  },
})
