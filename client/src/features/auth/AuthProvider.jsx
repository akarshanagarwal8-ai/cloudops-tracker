import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiRequestError } from '@/services/apiClient.js'
import { getCurrentUser, loginAccount, registerAccount } from '@/features/auth/authApi.js'
import {
  clearSession,
  getSession,
  saveSession,
  subscribeToSessionInvalidation,
} from '@/features/auth/sessionStore.js'
import { AuthContext } from '@/features/auth/AuthContext.js'

const anonymousState = { status: 'unauthenticated', user: null, sessionPersistence: true }

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(() => (
    getSession()
      ? { status: 'restoring', user: null, sessionPersistence: true }
      : anonymousState
  ))
  const operationRef = useRef(0)

  const verifySession = useCallback(async () => {
    const session = getSession()
    if (!session) {
      operationRef.current += 1
      return false
    }

    const operation = ++operationRef.current
    try {
      const user = await getCurrentUser()
      if (operation !== operationRef.current) return false
      const persisted = saveSession({ accessToken: session.accessToken, user })
      setAuthState({ status: 'authenticated', user, sessionPersistence: persisted })
      return true
    } catch (error) {
      if (operation !== operationRef.current) return false
      if (error?.status === 401) {
        clearSession()
        setAuthState(anonymousState)
      } else {
        setAuthState({ status: 'unavailable', user: session.user, sessionPersistence: true })
      }
      return false
    }
  }, [])

  useEffect(() => {
    let active = true
    const unsubscribe = subscribeToSessionInvalidation((session) => {
      if (session === null) {
        operationRef.current += 1
        if (active) setAuthState(anonymousState)
      }
    })

    if (getSession()) {
      queueMicrotask(() => {
        if (active) void verifySession()
      })
    }
    return () => {
      active = false
      unsubscribe()
    }
  }, [verifySession])

  const establishSession = useCallback(async (request) => {
    const operation = ++operationRef.current
    const session = await request
    if (operation !== operationRef.current) {
      throw new ApiRequestError({ message: 'This sign-in attempt was cancelled.', code: 'AUTH_OPERATION_SUPERSEDED' })
    }

    const persisted = saveSession(session)
    setAuthState({ status: 'authenticated', user: session.user, sessionPersistence: persisted })
    return session.user
  }, [])

  const login = useCallback((values) => establishSession(loginAccount(values)), [establishSession])
  const register = useCallback((values) => establishSession(registerAccount(values)), [establishSession])

  const logout = useCallback(() => {
    operationRef.current += 1
    clearSession()
    setAuthState(anonymousState)
  }, [])

  const value = useMemo(() => ({
    ...authState,
    login,
    register,
    logout,
    verifySession,
  }), [authState, login, register, logout, verifySession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
