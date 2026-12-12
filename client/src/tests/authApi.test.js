import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/services/apiClient.js', () => ({
  apiClient: api,
  ApiRequestError: class ApiRequestError extends Error {
    constructor(options) { super(options.message); Object.assign(this, options) }
  },
}))

import { getCurrentUser, loginAccount, registerAccount } from '@/features/auth/authApi.js'

const user = { id: 'user-123', name: 'Ada Lovelace', email: 'ada@example.com' }
const token = 'isolated-test-token'

beforeEach(() => vi.clearAllMocks())

describe('authentication API contract', () => {
  it('posts registration credentials and reads the actual response envelope', async () => {
    api.post.mockResolvedValue({ status: 201, data: { success: true, data: { user, accessToken: token } } })
    const values = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' }
    await expect(registerAccount(values)).resolves.toEqual({ user, accessToken: token })
    expect(api.post).toHaveBeenCalledWith('/auth/register', values, { timeout: 75_000 })
  })

  it('posts login credentials and reads the actual response envelope', async () => {
    api.post.mockResolvedValue({ status: 200, data: { success: true, data: { user, accessToken: token } } })
    const values = { email: 'ada@example.com', password: 'correct-horse' }
    await expect(loginAccount(values)).resolves.toEqual({ user, accessToken: token })
    expect(api.post).toHaveBeenCalledWith('/auth/login', values, { timeout: 75_000 })
  })

  it('requests the authenticated user profile with the authenticated client option', async () => {
    api.get.mockResolvedValue({ status: 200, data: { success: true, data: { user } } })
    await expect(getCurrentUser()).resolves.toEqual(user)
    expect(api.get).toHaveBeenCalledWith('/auth/me', { requiresAuth: true, timeout: 75_000 })
  })

  it('does not automatically retry a login mutation after a network error', async () => {
    api.post.mockRejectedValue(new Error('network unavailable'))
    const values = { email: 'ada@example.com', password: 'correct-horse' }

    await expect(loginAccount(values)).rejects.toThrow('network unavailable')
    expect(api.post).toHaveBeenCalledTimes(1)
    expect(api.post).toHaveBeenCalledWith('/auth/login', values, { timeout: 75_000 })
  })

  it('rejects malformed success envelopes instead of inventing a session', async () => {
    api.post.mockResolvedValue({ status: 200, data: { success: true, data: { user } } })
    await expect(loginAccount({ email: user.email, password: 'correct-horse' }))
      .rejects.toMatchObject({ code: 'INVALID_API_RESPONSE' })
  })

  it('keeps only the documented public user fields from an API response', async () => {
    api.post.mockResolvedValue({
      status: 200,
      data: { success: true, data: { user: { ...user, passwordHash: 'must-not-be-kept' }, accessToken: token } },
    })
    const result = await loginAccount({ email: user.email, password: 'correct-horse' })
    expect(result.user).toEqual(user)
    expect(JSON.stringify(result)).not.toContain('passwordHash')
  })
})
