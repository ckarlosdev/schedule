export interface AppConfig {
  jobManagementUrl: string
  gatewayUrl: string
  useMocks: boolean
}

export type ConfigEnv = Partial<
  Record<'VITE_JOB_MANAGEMENT_URL' | 'VITE_GATEWAY_URL' | 'VITE_USE_MOCKS', string | undefined>
>

export const DEFAULT_JOB_MANAGEMENT_URL = 'http://localhost:8083'
export const DEFAULT_GATEWAY_URL = 'https://api-gateway-px44.onrender.com'

/** Returns the trimmed URL without trailing slashes, or the fallback when it is missing or blank. */
function baseUrl(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? fallback : trimmed.replace(/\/+$/, '')
}

/** Pure: builds the app configuration from Vite-style environment variables. */
export function readConfig(env: ConfigEnv): AppConfig {
  return {
    jobManagementUrl: baseUrl(env.VITE_JOB_MANAGEMENT_URL, DEFAULT_JOB_MANAGEMENT_URL),
    gatewayUrl: baseUrl(env.VITE_GATEWAY_URL, DEFAULT_GATEWAY_URL),
    useMocks: env.VITE_USE_MOCKS === 'true',
  }
}

export const config: AppConfig = readConfig(import.meta.env)
