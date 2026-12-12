import { describe, expect, it } from 'vitest'
import {
  ApiConfigurationError,
  ApiRequestError,
  createApiClient,
  normalizeApiError,
  resolveApiBaseUrl,
} from '@/services/apiClient.js'

describe('API client foundation', () => {
  it('validates and normalizes the configured API base URL', () => {
    expect(resolveApiBaseUrl('http://localhost:5000/api/v1/'))
      .toBe('http://localhost:5000/api/v1')
    expect(() => resolveApiBaseUrl('')).toThrow(ApiConfigurationError)
    expect(() => resolveApiBaseUrl('javascript:alert(1)')).toThrow(/HTTP\(S\)/)
    expect(() => resolveApiBaseUrl('https://user:pass@example.test/api')).toThrow(/credentials/)
    expect(createApiClient({ baseURL: 'https://api.example.test/v1' }).defaults.timeout)
      .toBe(12_000)
  })

  it('joins the configured /api/v1 prefix to auth, dashboard, and incident paths once', () => {
    const client = createApiClient({ baseURL: 'https://api.example.test/api/v1/' })
    const paths = [
      '/auth/login',
      '/auth/register',
      '/auth/me',
      '/dashboard/stats',
      '/incidents',
      '/incidents/64a000000000000000000001/status',
    ]

    expect(paths.map((url) => client.getUri({ url }))).toEqual([
      'https://api.example.test/api/v1/auth/login',
      'https://api.example.test/api/v1/auth/register',
      'https://api.example.test/api/v1/auth/me',
      'https://api.example.test/api/v1/dashboard/stats',
      'https://api.example.test/api/v1/incidents',
      'https://api.example.test/api/v1/incidents/64a000000000000000000001/status',
    ])
  })

  it('normalizes backend, network, and client-configuration errors consistently', () => {
    const backendError = normalizeApiError({
      response: {
        status: 404,
        data: { success: false, error: { message: 'Incident not found' } },
      },
    })
    expect(backendError).toBeInstanceOf(ApiRequestError)
    expect(backendError).toMatchObject({ status: 404, message: 'Incident not found' })

    const networkError = normalizeApiError({ code: 'ECONNABORTED' })
    expect(networkError).toMatchObject({
      code: 'ECONNABORTED',
      message: 'Unable to reach CloudOps Tracker. Check your connection and try again.',
    })

    const configurationError = normalizeApiError(new ApiConfigurationError('Set the API URL.'))
    expect(configurationError).toMatchObject({
      code: 'CLIENT_CONFIGURATION',
      message: 'Set the API URL.',
    })
  })
})
