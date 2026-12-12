import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth.js'
import { getIncidentById } from '@/features/incidents/incidentApi.js'

export function useIncident(incidentId) {
  const { user } = useAuth()
  const ownerId = user?.id ?? null
  const [state, setState] = useState({ ownerId, incidentId, data: null, isLoading: true, isRefreshing: false, error: null })
  const requestSequence = useRef(0)
  const controller = useRef(null)

  const refresh = useCallback(async () => {
    if (!ownerId || !incidentId) return null
    controller.current?.abort()
    const requestController = new AbortController()
    controller.current = requestController
    const sequence = ++requestSequence.current
    setState((current) => {
      const sameIdentity = current.ownerId === ownerId && current.incidentId === incidentId
      const data = sameIdentity ? current.data : null
      return {
        ownerId,
        incidentId,
        data,
        isLoading: !data,
        isRefreshing: Boolean(data),
        error: null,
      }
    })

    try {
      const data = await getIncidentById(incidentId, { signal: requestController.signal })
      if (requestController.signal.aborted || sequence !== requestSequence.current) return null
      setState({ ownerId, incidentId, data, isLoading: false, isRefreshing: false, error: null })
      return data
    } catch (error) {
      if (requestController.signal.aborted || sequence !== requestSequence.current) return null
      setState((current) => ({
        ownerId,
        incidentId,
        data: current.ownerId === ownerId && current.incidentId === incidentId ? current.data : null,
        isLoading: false,
        isRefreshing: false,
        error,
      }))
      return null
    }
  }, [incidentId, ownerId])

  useEffect(() => {
    if (!ownerId || !incidentId) return undefined
    void refresh()
    return () => {
      requestSequence.current += 1
      controller.current?.abort()
    }
  }, [ownerId, incidentId, refresh])

  const sameIdentity = state.ownerId === ownerId && state.incidentId === incidentId
  return {
    data: sameIdentity ? state.data : null,
    isLoading: Boolean(ownerId && incidentId) && (!sameIdentity || state.isLoading),
    isRefreshing: sameIdentity && state.isRefreshing,
    error: sameIdentity ? state.error : null,
    refresh,
  }
}
