const AUTH_PATHS = new Set(['/login', '/register'])

export function safePostLoginDestination(candidate, fallback = '/dashboard') {
  if (typeof candidate !== 'string' || !candidate.startsWith('/') || candidate.startsWith('//')) {
    return fallback
  }

  try {
    const destination = new URL(candidate, window.location.origin)
    if (destination.origin !== window.location.origin || AUTH_PATHS.has(destination.pathname)) {
      return fallback
    }
    return `${destination.pathname}${destination.search}${destination.hash}`
  } catch {
    return fallback
  }
}
