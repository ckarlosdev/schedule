import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { QueryProvider } from './api'
import { NotFoundPage } from './pages/NotFoundPage'
import { SchedulePage } from './pages/SchedulePage'

// Dev-only component playground (design.md Decision 14). `import.meta.env.DEV` is a build-time
// `false` in production, so both this lazy import and its route below are tree-shaken away.
const PlaygroundPage = import.meta.env.DEV ? lazy(() => import('./pages/PlaygroundPage')) : null

/**
 * Providers and routes. A single route, `/`, holds the whole view state in its search parameters
 * (design.md Decision 5) and renders `SchedulePage`. Any other path renders `NotFoundPage`, which
 * redirects to `/`.
 *
 * Paths are relative to Vite's `base` (`import.meta.env.BASE_URL`): `/` in dev, E2E and the plain
 * build, `/schedule/` in the GitHub Pages build (`pnpm build:pages`).
 */
function App() {
  return (
    <QueryProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<SchedulePage />} />
          {import.meta.env.DEV && PlaygroundPage && (
            <Route
              path="/__playground"
              element={
                <Suspense fallback={null}>
                  <PlaygroundPage />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </QueryProvider>
  )
}

export default App
