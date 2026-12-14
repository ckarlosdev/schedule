import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_GATEWAY_URL,
  DEFAULT_JOB_MANAGEMENT_URL,
  readConfig,
  type ConfigEnv,
} from './config'

const PRODUCTION_JOB_MANAGEMENT_URL = 'https://job-management.example.com'
const CUSTOM_GATEWAY_URL = 'https://gateway.example.com'

describe('readConfig', () => {
  describe('defaults when variables are unset', () => {
    it('returns the three defaults for an empty env', () => {
      expect(readConfig({})).toEqual({
        jobManagementUrl: 'http://localhost:8083',
        gatewayUrl: 'https://api-gateway-px44.onrender.com',
        useMocks: false,
      })
    })

    it('exports the default URLs from design.md Decision 12', () => {
      expect(DEFAULT_JOB_MANAGEMENT_URL).toBe('http://localhost:8083')
      expect(DEFAULT_GATEWAY_URL).toBe('https://api-gateway-px44.onrender.com')
    })

    it('returns the defaults when the variables are explicitly undefined', () => {
      expect(
        readConfig({
          VITE_JOB_MANAGEMENT_URL: undefined,
          VITE_GATEWAY_URL: undefined,
          VITE_USE_MOCKS: undefined,
        }),
      ).toEqual({
        jobManagementUrl: DEFAULT_JOB_MANAGEMENT_URL,
        gatewayUrl: DEFAULT_GATEWAY_URL,
        useMocks: false,
      })
    })
  })

  describe('Configurable service endpoints', () => {
    it('Switching from local to production backend: uses the production Job Management URL when set', () => {
      const result = readConfig({ VITE_JOB_MANAGEMENT_URL: PRODUCTION_JOB_MANAGEMENT_URL })

      expect(result.jobManagementUrl).toBe(PRODUCTION_JOB_MANAGEMENT_URL)
      expect(result.gatewayUrl).toBe(DEFAULT_GATEWAY_URL)
      expect(result.useMocks).toBe(false)
    })

    it('reads the gateway URL when set', () => {
      const result = readConfig({ VITE_GATEWAY_URL: CUSTOM_GATEWAY_URL })

      expect(result.gatewayUrl).toBe(CUSTOM_GATEWAY_URL)
      expect(result.jobManagementUrl).toBe(DEFAULT_JOB_MANAGEMENT_URL)
    })

    it('reads every variable when all are set', () => {
      expect(
        readConfig({
          VITE_JOB_MANAGEMENT_URL: PRODUCTION_JOB_MANAGEMENT_URL,
          VITE_GATEWAY_URL: CUSTOM_GATEWAY_URL,
          VITE_USE_MOCKS: 'true',
        }),
      ).toEqual({
        jobManagementUrl: PRODUCTION_JOB_MANAGEMENT_URL,
        gatewayUrl: CUSTOM_GATEWAY_URL,
        useMocks: true,
      })
    })

    it.each<[string, ConfigEnv]>([
      ['an empty Job Management URL', { VITE_JOB_MANAGEMENT_URL: '' }],
      ['a whitespace-only Job Management URL', { VITE_JOB_MANAGEMENT_URL: '   ' }],
      ['a tab/newline Job Management URL', { VITE_JOB_MANAGEMENT_URL: '\t\n' }],
    ])('falls back to the Job Management default for %s', (_label, env) => {
      expect(readConfig(env).jobManagementUrl).toBe(DEFAULT_JOB_MANAGEMENT_URL)
    })

    it.each<[string, ConfigEnv]>([
      ['an empty gateway URL', { VITE_GATEWAY_URL: '' }],
      ['a whitespace-only gateway URL', { VITE_GATEWAY_URL: '   ' }],
    ])('falls back to the gateway default for %s', (_label, env) => {
      expect(readConfig(env).gatewayUrl).toBe(DEFAULT_GATEWAY_URL)
    })

    it.each([
      ['https://job-management.example.com/', 'https://job-management.example.com'],
      ['https://job-management.example.com//', 'https://job-management.example.com'],
      ['http://localhost:9000/', 'http://localhost:9000'],
      ['https://job-management.example.com/base/', 'https://job-management.example.com/base'],
    ])('strips the trailing slash from Job Management URL %j', (input, expected) => {
      expect(readConfig({ VITE_JOB_MANAGEMENT_URL: input }).jobManagementUrl).toBe(expected)
    })

    it('strips the trailing slash from the gateway URL', () => {
      expect(readConfig({ VITE_GATEWAY_URL: 'https://gateway.example.com/' }).gatewayUrl).toBe(
        'https://gateway.example.com',
      )
    })

    it('trims surrounding whitespace from a set URL', () => {
      expect(
        readConfig({ VITE_JOB_MANAGEMENT_URL: '  https://job-management.example.com/  ' })
          .jobManagementUrl,
      ).toBe('https://job-management.example.com')
    })
  })

  describe('Mock data mode for development', () => {
    it('Running without a backend: enables mock mode when VITE_USE_MOCKS is "true"', () => {
      expect(readConfig({ VITE_USE_MOCKS: 'true' }).useMocks).toBe(true)
    })

    it.each<[string, string | undefined]>([
      ['"false"', 'false'],
      ['empty string', ''],
      ['"TRUE"', 'TRUE'],
      ['"1"', '1'],
      ['undefined', undefined],
    ])('keeps mock mode off when VITE_USE_MOCKS is %s', (_label, value) => {
      expect(readConfig({ VITE_USE_MOCKS: value }).useMocks).toBe(false)
    })
  })
})

describe('config (exported from import.meta.env)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('reflects the variables set in import.meta.env', async () => {
    vi.stubEnv('VITE_JOB_MANAGEMENT_URL', PRODUCTION_JOB_MANAGEMENT_URL)
    vi.stubEnv('VITE_GATEWAY_URL', `${CUSTOM_GATEWAY_URL}/`)
    vi.stubEnv('VITE_USE_MOCKS', 'true')
    vi.resetModules()

    const { config } = await import('./config')

    expect(config).toEqual({
      jobManagementUrl: PRODUCTION_JOB_MANAGEMENT_URL,
      gatewayUrl: CUSTOM_GATEWAY_URL,
      useMocks: true,
    })
  })

  it('applies the defaults when the variables are unset in import.meta.env', async () => {
    vi.stubEnv('VITE_JOB_MANAGEMENT_URL', undefined)
    vi.stubEnv('VITE_GATEWAY_URL', undefined)
    vi.stubEnv('VITE_USE_MOCKS', undefined)
    vi.resetModules()

    const { config } = await import('./config')

    expect(config).toEqual({
      jobManagementUrl: DEFAULT_JOB_MANAGEMENT_URL,
      gatewayUrl: DEFAULT_GATEWAY_URL,
      useMocks: false,
    })
  })
})
