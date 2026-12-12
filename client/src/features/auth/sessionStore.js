const SESSION_KEY = 'cloudops-session'
const listeners = new Set()
let volatileSession = null
let sessionVersion = 0

function isSession(value) {
  return Boolean(
    value
    && typeof value.accessToken === 'string'
    && value.accessToken.length > 0
    && value.user
    && typeof value.user.id === 'string'
    && typeof value.user.name === 'string'
    && typeof value.user.email === 'string',
  )
}

function sanitizeSession(value) {
  const user = {
    id: value.user.id,
    name: value.user.name,
    email: value.user.email,
    ...(typeof value.user.createdAt === 'string' ? { createdAt: value.user.createdAt } : {}),
    ...(typeof value.user.updatedAt === 'string' ? { updatedAt: value.user.updatedAt } : {}),
  }
  return { accessToken: value.accessToken, user }
}

export function getSession() {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return volatileSession
    const parsed = JSON.parse(raw)
    if (!isSession(parsed)) {
      window.sessionStorage.removeItem(SESSION_KEY)
      volatileSession = null
      return null
    }
    volatileSession = sanitizeSession(parsed)
    return volatileSession
  } catch {
    return volatileSession
  }
}

export function getAccessToken() {
  return getSession()?.accessToken ?? null
}

export function getSessionVersion() {
  return sessionVersion
}

export function saveSession(session) {
  if (!isSession(session)) throw new TypeError('The authentication response did not include a valid user session.')
  sessionVersion += 1
  volatileSession = sanitizeSession(session)
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(volatileSession))
    return true
  } catch {
    return false
  }
}

export function clearSession() {
  const hadSession = Boolean(getSession())
  if (hadSession) sessionVersion += 1
  volatileSession = null
  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // In-memory session cleanup still succeeds if browser storage is unavailable.
  }
  if (hadSession) listeners.forEach((listener) => listener(null))
  return hadSession
}

export function subscribeToSessionInvalidation(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const sessionStorageKey = SESSION_KEY
