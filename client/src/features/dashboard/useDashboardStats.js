import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth.js'
import { getDashboardStats } from '@/features/dashboard/dashboardApi.js'

function emptyState(ownerId = null) {
  return {
    ownerId,
    data: null,
    isLoading: Boolean(ownerId),
    isRefreshing: false,
    error: null,
    lastUpdated: null,
    isStale: false,
  }
}

export function useDashboardStats() {
  const { user } = useAuth()
  const ownerId = user?.id ?? null
  const [state, setState] = useState(() => emptyState(ownerId))
  const sequenceRef = useRef(0)
  const controllerRef = useRef(null)

  const refresh = useCallback(async () => {
    if (!ownerId) return false

    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const sequence = ++sequenceRef.current

    setState((current) => {
      const sameOwner = current.ownerId === ownerId
      const data = sameOwner ? current.data : null
      return {
        ownerId,
        data,
        isLoading: !data,
        isRefreshing: Boolean(data),
        error: null,
        lastUpdated: sameOwner ? current.lastUpdated : null,
        isStale: sameOwner && current.isStale,
      }
    })

    try {
      const data = await getDashboardStats({ signal: controller.signal })
      if (controller.signal.aborted || sequence !== sequenceRef.current) return false
      setState({
        ownerId,
        data,
        isLoading: false,
        isRefreshing: false,
        error: null,
        lastUpdated: new Date(),
        isStale: false,
      })
      return true
    } catch (error) {
      if (controller.signal.aborted || sequence !== sequenceRef.current) return false
      setState((current) => {
        const sameOwner = current.ownerId === ownerId
        const data = sameOwner ? current.data : null
        return {
          ownerId,
          data,
          isLoading: false,
          isRefreshing: false,
          error,
          lastUpdated: sameOwner ? current.lastUpdated : null,
          isStale: Boolean(data),
        }
      })
      return false
    }
  }, [ownerId])

  useEffect(() => {
    if (!ownerId) {
      sequenceRef.current += 1
      controllerRef.current?.abort()
      return undefined
    }

    void refresh()
    return () => {
      sequenceRef.current += 1
      controllerRef.current?.abort()
    }
  }, [ownerId, refresh])

  const sameOwner = state.ownerId === ownerId
  return {
    data: sameOwner ? state.data : null,
    isLoading: ownerId ? (!sameOwner || state.isLoading) : false,
    isRefreshing: sameOwner && state.isRefreshing,
    error: sameOwner ? state.error : null,
    lastUpdated: sameOwner ? state.lastUpdated : null,
    isStale: sameOwner && state.isStale,
    refresh,
  }
}
