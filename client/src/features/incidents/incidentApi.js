import { z } from 'zod'
import { ApiRequestError, apiClient } from '@/services/apiClient.js'

export const INCIDENT_STATUSES = ['Open', 'In Progress', 'Resolved']
export const INCIDENT_PRIORITIES = ['Low', 'Medium', 'High', 'Critical']
export const INCIDENT_CATEGORIES = ['Infrastructure', 'Network', 'Database', 'Security', 'Application', 'Other']
export const INCIDENT_SORT_FIELDS = ['createdAt', 'updatedAt', 'title', 'priority']

const validDate = z.string().refine((value) => Number.isFinite(Date.parse(value)))
const incidentSchema = z.object({
  _id: z.string().regex(/^[\da-f]{24}$/i),
  referenceId: z.string().min(1),
  title: z.string(),
  description: z.string(),
  category: z.enum(INCIDENT_CATEGORIES),
  priority: z.enum(INCIDENT_PRIORITIES),
  status: z.enum(INCIDENT_STATUSES),
  resolutionNotes: z.string(),
  startedAt: validDate.nullable(),
  resolvedAt: validDate.nullable(),
  statusHistory: z.array(z.object({
    fromStatus: z.enum(INCIDENT_STATUSES).nullable(),
    toStatus: z.enum(INCIDENT_STATUSES),
    changedBy: z.string().min(1),
    changedAt: validDate,
  })),
  createdAt: validDate,
  updatedAt: validDate,
})

const listIncidentSchema = incidentSchema.pick({
  _id: true,
  referenceId: true,
  title: true,
  category: true,
  priority: true,
  status: true,
  createdAt: true,
  updatedAt: true,
})

const paginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNextPage: z.boolean(),
  hasPreviousPage: z.boolean(),
}).strict()

const listResponseSchema = z.object({
  incidents: z.array(listIncidentSchema),
  pagination: paginationSchema,
}).strict()

function unwrapIncident(response) {
  const body = response?.data
  const parsed = body?.success === true
    ? z.object({ incident: incidentSchema }).safeParse(body.data)
    : null

  if (!parsed?.success) {
    throw new ApiRequestError({
      message: 'The incident response was not in the expected format.',
      status: response?.status ?? null,
      code: 'INVALID_API_RESPONSE',
    })
  }

  const { _id, ...incident } = parsed.data.incident
  return { ...incident, id: _id }
}

export async function getIncidents(query, { signal } = {}) {
  const response = await apiClient.get('/incidents', {
    requiresAuth: true,
    params: query,
    signal,
  })
  const body = response?.data
  const parsed = body?.success === true ? listResponseSchema.safeParse(body.data) : null

  if (!parsed?.success) {
    throw new ApiRequestError({
      message: 'The incidents response was not in the expected format.',
      status: response?.status ?? null,
      code: 'INVALID_API_RESPONSE',
    })
  }

  return {
    ...parsed.data,
    incidents: parsed.data.incidents.map(({ _id, ...incident }) => ({ ...incident, id: _id })),
  }
}

export async function createIncident(input) {
  const response = await apiClient.post('/incidents', input, { requiresAuth: true })
  return unwrapIncident(response)
}

export async function getIncidentById(id, { signal } = {}) {
  const response = await apiClient.get(`/incidents/${encodeURIComponent(id)}`, {
    requiresAuth: true,
    signal,
  })
  return unwrapIncident(response)
}

export async function updateIncidentMetadata(id, input) {
  const response = await apiClient.patch(`/incidents/${encodeURIComponent(id)}`, input, { requiresAuth: true })
  return unwrapIncident(response)
}

export async function updateIncidentStatus(id, input) {
  const response = await apiClient.patch(`/incidents/${encodeURIComponent(id)}/status`, input, { requiresAuth: true })
  return unwrapIncident(response)
}

export async function deleteIncident(id) {
  const response = await apiClient.delete(`/incidents/${encodeURIComponent(id)}`, { requiresAuth: true })
  if (response?.data?.success !== true || response?.data?.message !== 'Incident deleted successfully') {
    throw new ApiRequestError({
      message: 'The delete response was not in the expected format.',
      status: response?.status ?? null,
      code: 'INVALID_API_RESPONSE',
    })
  }
  return true
}
