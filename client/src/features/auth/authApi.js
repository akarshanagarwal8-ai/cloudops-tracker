import { ApiRequestError, apiClient } from '@/services/apiClient.js'

// Render Free services may take about a minute to spin up after idle.
// Bound only the first-step auth requests; other API calls keep the 12s default.
const AUTH_REQUEST_TIMEOUT = 75_000

function requireSuccessEnvelope(response, endpoint) {
  const body = response?.data
  if (body?.success !== true || !body?.data) {
    throw new ApiRequestError({
      message: `The ${endpoint} response was not in the expected format.`,
      status: response?.status ?? null,
      code: 'INVALID_API_RESPONSE',
    })
  }
  return body.data
}

function requireUser(user) {
  if (
    !user
    || typeof user.id !== 'string'
    || typeof user.name !== 'string'
    || typeof user.email !== 'string'
  ) {
    throw new ApiRequestError({ message: 'The API returned an invalid user profile.', code: 'INVALID_API_RESPONSE' })
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    ...(typeof user.createdAt === 'string' ? { createdAt: user.createdAt } : {}),
    ...(typeof user.updatedAt === 'string' ? { updatedAt: user.updatedAt } : {}),
  }
}

function requireSession(data, endpoint) {
  const user = requireUser(data?.user)
  if (typeof data?.accessToken !== 'string' || !data.accessToken) {
    throw new ApiRequestError({
      message: `The ${endpoint} response did not include an access token.`,
      code: 'INVALID_API_RESPONSE',
    })
  }
  return { user, accessToken: data.accessToken }
}

export async function registerAccount(values) {
  const response = await apiClient.post('/auth/register', values, { timeout: AUTH_REQUEST_TIMEOUT })
  return requireSession(requireSuccessEnvelope(response, 'registration'), 'registration')
}

export async function loginAccount(values) {
  const response = await apiClient.post('/auth/login', values, { timeout: AUTH_REQUEST_TIMEOUT })
  return requireSession(requireSuccessEnvelope(response, 'login'), 'login')
}

export async function getCurrentUser() {
  const response = await apiClient.get('/auth/me', { requiresAuth: true, timeout: AUTH_REQUEST_TIMEOUT })
  const data = requireSuccessEnvelope(response, 'profile')
  return requireUser(data.user)
}
