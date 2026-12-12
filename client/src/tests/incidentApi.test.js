import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }))
vi.mock('@/services/apiClient.js', () => ({
  apiClient: api,
  ApiRequestError: class ApiRequestError extends Error {
    constructor(options) { super(options.message); Object.assign(this, options) }
  },
}))

import { createIncident, deleteIncident, getIncidentById, getIncidents, updateIncidentMetadata, updateIncidentStatus } from '@/features/incidents/incidentApi.js'

const incident = {
  _id: '64a000000000000000000001',
  referenceId: 'INC-20261211-A1B2C3D4',
  title: 'API gateway latency',
  category: 'Network',
  priority: 'High',
  status: 'In Progress',
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T11:00:00.000Z',
  createdBy: '64a000000000000000000002',
  description: 'Latency increased across edge regions.',
}

beforeEach(() => vi.clearAllMocks())

describe('incident API module', () => {
  it('requests the authenticated list with exact backend query parameters and normalizes IDs', async () => {
    const signal = new AbortController().signal
    const query = { search: 'gateway', status: 'Open', priority: 'Critical', category: 'Network', page: 2, limit: 10, sortBy: 'priority', sortOrder: 'desc' }
    api.get.mockResolvedValue({ status: 200, data: { success: true, data: {
      incidents: [incident],
      pagination: { page: 2, limit: 10, totalItems: 21, totalPages: 3, hasNextPage: true, hasPreviousPage: true },
    } } })

    await expect(getIncidents(query, { signal })).resolves.toEqual({
      incidents: [{
        id: incident._id,
        referenceId: incident.referenceId,
        title: incident.title,
        category: incident.category,
        priority: incident.priority,
        status: incident.status,
        createdAt: incident.createdAt,
        updatedAt: incident.updatedAt,
      }],
      pagination: { page: 2, limit: 10, totalItems: 21, totalPages: 3, hasNextPage: true, hasPreviousPage: true },
    })
    expect(api.get).toHaveBeenCalledWith('/incidents', { requiresAuth: true, params: query, signal })
  })

  it('rejects an unexpected or malformed list response', async () => {
    api.get.mockResolvedValue({ status: 200, data: { success: true, data: { incidents: [], pagination: {} } } })
    await expect(getIncidents({ page: 1 })).rejects.toMatchObject({ code: 'INVALID_API_RESPONSE' })
  })

  it('uses authenticated CRUD methods and sends only the supplied metadata payload', async () => {
    const fullIncident = {
      ...incident,
      resolutionNotes: '',
      startedAt: null,
      resolvedAt: null,
      statusHistory: [{ fromStatus: null, toStatus: 'Open', changedBy: '64a000000000000000000002', changedAt: incident.createdAt }],
    }
    const envelope = { status: 200, data: { success: true, data: { incident: fullIncident } } }
    api.post.mockResolvedValueOnce({ ...envelope, status: 201 })
    api.get.mockResolvedValueOnce(envelope)
    api.patch.mockResolvedValueOnce(envelope)
    api.patch.mockResolvedValueOnce(envelope)
    api.delete.mockResolvedValueOnce({ status: 200, data: { success: true, message: 'Incident deleted successfully' } })
    const input = { title: 'API gateway latency', description: 'Latency increased across edge regions.', category: 'Network', priority: 'High' }
    const signal = new AbortController().signal

    await createIncident(input)
    await getIncidentById(incident._id, { signal })
    await updateIncidentMetadata(incident._id, { title: 'API gateway latency in region' })
    await updateIncidentStatus(incident._id, { status: 'Resolved', resolutionNotes: 'Recovered and verified.' })
    await deleteIncident(incident._id)

    expect(api.post).toHaveBeenCalledWith('/incidents', input, { requiresAuth: true })
    expect(api.get).toHaveBeenCalledWith(`/incidents/${incident._id}`, { requiresAuth: true, signal })
    expect(api.patch).toHaveBeenCalledWith(`/incidents/${incident._id}`, { title: 'API gateway latency in region' }, { requiresAuth: true })
    expect(api.patch).toHaveBeenCalledWith(`/incidents/${incident._id}/status`, { status: 'Resolved', resolutionNotes: 'Recovered and verified.' }, { requiresAuth: true })
    expect(api.delete).toHaveBeenCalledWith(`/incidents/${incident._id}`, { requiresAuth: true })
  })
})
