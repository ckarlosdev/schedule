import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { config } from './config'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found')
}

function requestOf(data: unknown): Request | null {
  if (typeof data === 'object' && data !== null && 'request' in data && data.request instanceof Request) {
    return data.request
  }
  return null
}

/**
 * Mock mode (design.md Decision 12): starts the MSW worker before the first render, so no request
 * can reach the backends. A request to a backend base URL without a handler is an error and never
 * passes through; anything else (Vite modules, assets) is bypassed.
 */
async function enableMocking(): Promise<void> {
  // Same rule as `config.useMocks`, but written against `import.meta.env` so the bundler can fold
  // it to a constant and drop the MSW and fixture chunk from non-mock builds.
  if (import.meta.env.VITE_USE_MOCKS !== 'true' || !config.useMocks) {
    return
  }
  const { worker } = await import('./mocks/browser')
  const backendPrefixes = [config.jobManagementUrl, config.gatewayUrl].map((url) => `${url}/`)

  await worker.start({
    // MSW v3: returning from this callback lets the request pass through; `defaults.error()` only
    // prints. Throwing a Response makes MSW answer with it, so the request never hits the network.
    onUnhandledFrame: async ({ frame, defaults }) => {
      const request = frame.protocol === 'http' ? requestOf(frame.data) : null
      if (!request || !backendPrefixes.some((prefix) => request.url.startsWith(prefix))) {
        return
      }
      await defaults.error()
      throw Response.json(
        { error: 'Not Implemented', message: `Mock mode has no handler for ${request.method} ${request.url}` },
        { status: 501 },
      )
    },
  })
}

function renderApp(root: HTMLElement): void {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

enableMocking().then(
  () => renderApp(rootElement),
  (error: unknown) => {
    console.error('Mock mode failed to start', error)
    rootElement.textContent = 'Mock mode failed to start. See the browser console for details.'
  },
)
