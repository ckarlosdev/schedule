import { setupWorker } from 'msw/browser'
import { createHandlers } from './handlers'

/** Browser worker for mock mode. The short delay keeps the loading state visible in dev. */
export const worker = setupWorker(...createHandlers({ delayMs: 300 }))
