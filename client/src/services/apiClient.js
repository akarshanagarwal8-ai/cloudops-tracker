import axios from 'axios'
import { clearSession, getAccessToken, getSessionVersion } from '@/features/auth/sessionStore.js'

export class ApiConfigurationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ApiConfigurationError'
    this.code = 'CLIENT_CONFIGURATION'
  }
}

export class ApiRequestError extends Error {
  constructor({ message, status = null, code = null, details = null }) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function resolveApiBaseUrl(value = import.meta.env.VITE_API_BASE_URL) {
  if (!value?.trim()) {
    throw new ApiConfigurationError(
      'VITE_API_BASE_URL is missing. Set it in client/.env.local using client/.env.example.',
    )
  }

  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw new ApiConfigurationError('VITE_API_BASE_URL must be a valid absolute HTTP(S) URL.')
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new ApiConfigurationError('VITE_API_BASE_URL must use HTTP(S) and contain no credentials.')
  }

  if (url.search || url.hash) {
    throw new ApiConfigurationError('VITE_API_BASE_URL cannot include a query string or fragment.')
  }

  return url.toString().replace(/\/$/, '')
}

export function normalizeApiError(error) {
  if (error instanceof ApiRequestError) return error
  if (error instanceof ApiConfigurationError) {
    return new ApiRequestError({ message: error.message, code: error.code })
  }

  const status = error?.response?.status ?? null
  const responseBody = error?.response?.data
  const message = responseBody?.error?.message
    ?? responseBody?.message
    ?? (status
      ? `The request failed with status ${status}.`
      : 'Unable to reach CloudOps Tracker. Check your connection and try again.')

  return new ApiRequestError({
    message,
    status,
    code: error?.code ?? null,
    details: responseBody?.error?.details ?? null,
  })
}

export function createApiClient({ baseURL, timeout = 12_000 } = {}) {
  const client = axios.create({
    baseURL: baseURL ? resolveApiBaseUrl(baseURL) : undefined,
    timeout,
    headers: { Accept: 'application/json' },
  })

  client.interceptors.request.use((config) => {
    if (!config.baseURL) config.baseURL = resolveApiBaseUrl()
    if (config.requiresAuth) {
      const accessToken = getAccessToken()
      if (!accessToken) {
        throw new ApiRequestError({ message: 'Authentication is required.', status: 401 })
      }
      config.authSessionToken = accessToken
      config.authSessionVersion = getSessionVersion()
      config.headers.set('Authorization', `Bearer ${accessToken}`)
    }
    return config
  }, (error) => Promise.reject(normalizeApiError(error)))

  client.interceptors.response.use((response) => response, (error) => {
    if (
      error?.response?.status === 401
      && error?.config?.requiresAuth
      && error?.config?.authSessionToken === getAccessToken()
      && error?.config?.authSessionVersion === getSessionVersion()
    ) clearSession()
    return Promise.reject(normalizeApiError(error))
  })

  return client
}

export const apiClient = createApiClient()
