import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/apiClient.js', () => ({
  apiClient: api,
  ApiRequestError: class ApiRequestError extends Error {
    constructor(options) { super(options.message); Object.assign(this, options) }
  },
}))

import { getDashboardStats } from '@/features/dashboard/dashboardApi.js'

const data = {
  totalIncidents: 1,
  statusCounts: { Open: 1, 'In Progress': 0, Resolved: 0 },
  priorityCounts: { Low: 1, Medium: 0, High: 0, Critical: 0 },
  categoryCounts: { Infrastructure: 1, Network: 0, Database: 0, Security: 0, Application: 0, Other: 0 },
  criticalUnresolved: 0,
  resolutionRate: 0,
  averageTimeToStartHours: null,
  meanTimeToResolutionHours: null,
  recentIncidents: [{
    id: 'incident-1',
    referenceId: 'INC-20261211-A1B2C3D4',
    title: 'API latency alert',
    category: 'Infrastructure',
    priority: 'Low',
    status: 'Open',
    createdAt: '2026-12-11T10:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
  }],
}

beforeEach(() => vi.clearAllMocks())

describe('dashboard API module', () => {
  it('requests the authenticated dashboard endpoint and validates its response envelope', async () => {
    const signal = new AbortController().signal
    api.get.mockResolvedValue({ status: 200, data: { success: true, data } })
    await expect(getDashboardStats({ signal })).resolves.toEqual(data)
    expect(api.get).toHaveBeenCalledWith('/dashboard/stats', { requiresAuth: true, signal })
  })

  it('rejects malformed dashboard payloads instead of filling values on the client', async () => {
    api.get.mockResolvedValue({ status: 200, data: { success: true, data: { ...data, totalIncidents: undefined } } })
    await expect(getDashboardStats()).rejects.toMatchObject({ code: 'INVALID_API_RESPONSE' })
  })
})
