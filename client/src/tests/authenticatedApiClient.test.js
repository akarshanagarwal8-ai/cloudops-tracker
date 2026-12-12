import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApiClient } from '@/services/apiClient.js'
import { clearSession, getAccessToken, getSession, saveSession } from '@/features/auth/sessionStore.js'

const firstSession = {
  accessToken: 'first-isolated-token',
  user: { id: 'user-one', name: 'Ada Lovelace', email: 'ada@example.com' },
}
const newerSession = {
  accessToken: 'first-isolated-token',
  user: { id: 'user-two', name: 'Grace Hopper', email: 'grace@example.com' },
}

beforeEach(() => clearSession())

describe('authenticated API client', () => {
  it('attaches the saved bearer token only to authenticated requests', async () => {
    saveSession(firstSession)
    const client = createApiClient({ baseURL: 'http://localhost:5000/api/v1' })
    let observedAuthorization
    client.defaults.adapter = async (config) => {
      observedAuthorization = config.headers.get('Authorization')
      return { data: { success: true }, status: 200, statusText: 'OK', headers: {}, config }
    }

    await client.get('/auth/me', { requiresAuth: true })
    expect(observedAuthorization).toBe(`Bearer ${firstSession.accessToken}`)
    await client.get('/health')
    expect(observedAuthorization).toBeUndefined()
  })

  it('clears the matching session after an authenticated 401', async () => {
    saveSession(firstSession)
    const client = createApiClient({ baseURL: 'http://localhost:5000/api/v1' })
    client.defaults.adapter = async (config) => {
      throw new AxiosError('unauthorized', 'ERR_BAD_REQUEST', config, null, {
        status: 401, statusText: 'Unauthorized', headers: {}, config,
        data: { success: false, error: { status: 401, message: 'Authentication required' } },
      })
    }

    await expect(client.get('/auth/me', { requiresAuth: true })).rejects.toMatchObject({ status: 401 })
    expect(getSession()).toBeNull()
  })

  it('does not let a stale 401 clear a newer session established by another request', async () => {
    saveSession(firstSession)
    const client = createApiClient({ baseURL: 'http://localhost:5000/api/v1' })
    client.defaults.adapter = async (config) => {
      saveSession(newerSession)
      throw new AxiosError('unauthorized', 'ERR_BAD_REQUEST', config, null, {
        status: 401, statusText: 'Unauthorized', headers: {}, config,
        data: { success: false, error: { status: 401, message: 'Authentication required' } },
      })
    }

    await expect(client.get('/auth/me', { requiresAuth: true })).rejects.toMatchObject({ status: 401 })
    expect(getAccessToken()).toBe(newerSession.accessToken)
  })
})
