import { isValid, parseISO } from 'date-fns'
import { delay, http, HttpResponse, type HttpHandler } from 'msw'
import { config } from '../config'
import { toIsoDate } from '../lib/dates'
import { fixture as defaultFixture, type Fixture } from './fixture'

export interface HandlersOptions {
  /** Data to serve. Defaults to the module fixture (relative to today, default seed). */
  fixture?: Fixture
  /** Job Management base URL. Defaults to `config.jobManagementUrl`. */
  jobManagementUrl?: string
  /** API gateway base URL. Defaults to `config.gatewayUrl`. */
  gatewayUrl?: string
  /** Artificial latency per response, in ms. Defaults to 0. */
  delayMs?: number
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** True for a real calendar date in `YYYY-MM-DD` form (rejects "2026-02-30"). */
function isIsoDate(value: string | null): value is string {
  if (value === null || !ISO_DATE_PATTERN.test(value)) {
    return false
  }
  const parsed = parseISO(value)
  return isValid(parsed) && toIsoDate(parsed) === value
}

/** Reads the inclusive `from` / `to` range, or `null` when either is missing or malformed. */
function readRange(request: Request): { from: string; to: string } | null {
  const params = new URL(request.url).searchParams
  const from = params.get('from')
  const to = params.get('to')
  return isIsoDate(from) && isIsoDate(to) ? { from, to } : null
}

function badRangeResponse() {
  return HttpResponse.json(
    {
      error: 'Bad Request',
      message: "Query parameters 'from' and 'to' are required and must be dates in YYYY-MM-DD format.",
    },
    { status: 400 },
  )
}

/**
 * Read-only MSW handlers for the five endpoints the app calls, served from a fixture.
 * Ranged endpoints filter `from <= date <= to` (inclusive) and answer 400 without a valid range,
 * like the real Job Management service.
 */
export function createHandlers(options: HandlersOptions = {}): HttpHandler[] {
  const data = options.fixture ?? defaultFixture
  const jobManagementUrl = options.jobManagementUrl ?? config.jobManagementUrl
  const gatewayUrl = options.gatewayUrl ?? config.gatewayUrl
  const delayMs = options.delayMs ?? 0

  const wait = async () => {
    if (delayMs > 0) {
      await delay(delayMs)
    }
  }

  const ranged = <T extends { date: string }>(path: string, records: () => readonly T[]) =>
    http.get(`${jobManagementUrl}/api/v2/job-management/${path}`, async ({ request }) => {
      await wait()
      const range = readRange(request)
      if (!range) {
        return badRangeResponse()
      }
      return HttpResponse.json(records().filter((record) => range.from <= record.date && record.date <= range.to))
    })

  return [
    ranged('schedules', () => data.schedules),
    ranged('absences', () => data.absences),
    ranged('published-days', () => data.publishedDays),
    http.get(`${gatewayUrl}/api/v1/job`, async () => {
      await wait()
      return HttpResponse.json(data.jobs)
    }),
    http.get(`${gatewayUrl}/api/v1/employee`, async () => {
      await wait()
      return HttpResponse.json(data.employees)
    }),
  ]
}

/** Handlers with the default fixture and the configured base URLs, for tests. */
export const handlers: HttpHandler[] = createHandlers()
