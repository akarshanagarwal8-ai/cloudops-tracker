import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth.js'
import { getIncidents } from '@/features/incidents/incidentApi.js'

function initialState(ownerId = null) {
  return {
    ownerId,
    data: null,
    isLoading: Boolean(ownerId),
    isRefreshing: false,
    error: null,
    isStale: false,
  }
}

export function useIncidents(query) {
  const { user } = useAuth()
  const ownerId = user?.id ?? null
  const queryKey = JSON.stringify(query)
  const [state, setState] = useState(() => initialState(ownerId))
  const sequence = useRef(0)
  const controller = useRef(null)

  const refresh = useCallback(async () => {
    if (!ownerId) return false
    controller.current?.abort()
    const requestController = new AbortController()
    controller.current = requestController
    const requestSequence = ++sequence.current

    setState((current) => {
      const sameOwner = current.ownerId === ownerId
      const data = sameOwner ? current.data : null
      return {
        ownerId,
        data,
        isLoading: !data,
        isRefreshing: Boolean(data),
        error: null,
        isStale: Boolean(data),
      }
    })

    try {
      const data = await getIncidents(JSON.parse(queryKey), { signal: requestController.signal })
      if (requestController.signal.aborted || requestSequence !== sequence.current) return false
      setState({ ownerId, data, isLoading: false, isRefreshing: false, error: null, isStale: false })
      return data
    } catch (error) {
      if (requestController.signal.aborted || requestSequence !== sequence.current) return false
      setState((current) => {
        const sameOwner = current.ownerId === ownerId
        const data = sameOwner ? current.data : null
        return {
          ownerId,
          data,
          isLoading: false,
          isRefreshing: false,
          error,
          isStale: Boolean(data),
        }
      })
      return false
    }
  }, [ownerId, queryKey])

  useEffect(() => {
    if (!ownerId) {
      sequence.current += 1
      controller.current?.abort()
      setState(initialState(null))
      return undefined
    }

    void refresh()
    return () => {
      sequence.current += 1
      controller.current?.abort()
    }
  }, [ownerId, refresh])

  const sameOwner = state.ownerId === ownerId
  return {
    data: sameOwner ? state.data : null,
    isLoading: Boolean(ownerId) && (!sameOwner || state.isLoading),
    isRefreshing: sameOwner && state.isRefreshing,
    error: sameOwner ? state.error : null,
    isStale: sameOwner && state.isStale,
    refresh,
  }
}
