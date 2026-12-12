import { z } from 'zod'
import { ApiRequestError, apiClient } from '@/services/apiClient.js'

const INCIDENT_STATUSES = ['Open', 'In Progress', 'Resolved']
const INCIDENT_PRIORITIES = ['Low', 'Medium', 'High', 'Critical']
const INCIDENT_CATEGORIES = ['Infrastructure', 'Network', 'Database', 'Security', 'Application', 'Other']
const countSchema = z.number().int().nonnegative()
const validDateString = z.string().refine((value) => Number.isFinite(Date.parse(value)))

export const dashboardStatsSchema = z.object({
  totalIncidents: countSchema,
  statusCounts: z.object({
    Open: countSchema,
    'In Progress': countSchema,
    Resolved: countSchema,
  }).strict(),
  priorityCounts: z.object({
    Low: countSchema,
    Medium: countSchema,
    High: countSchema,
    Critical: countSchema,
  }).strict(),
  categoryCounts: z.object({
    Infrastructure: countSchema,
    Network: countSchema,
    Database: countSchema,
    Security: countSchema,
    Application: countSchema,
    Other: countSchema,
  }).strict(),
  criticalUnresolved: countSchema,
  resolutionRate: z.number().finite().min(0).max(100),
  averageTimeToStartHours: z.number().finite().nonnegative().nullable(),
  meanTimeToResolutionHours: z.number().finite().nonnegative().nullable(),
  recentIncidents: z.array(z.object({
    id: z.string().min(1),
    referenceId: z.string().min(1),
    title: z.string(),
    category: z.enum(INCIDENT_CATEGORIES),
    priority: z.enum(INCIDENT_PRIORITIES),
    status: z.enum(INCIDENT_STATUSES),
    createdAt: validDateString,
    updatedAt: validDateString,
  }).strict()).max(5),
}).strict()

export async function getDashboardStats({ signal } = {}) {
  const response = await apiClient.get('/dashboard/stats', {
    requiresAuth: true,
    signal,
  })
  const body = response?.data
  if (body?.success !== true || !body?.data) {
    throw new ApiRequestError({
      message: 'The dashboard response was not in the expected format.',
      status: response?.status ?? null,
      code: 'INVALID_API_RESPONSE',
    })
  }

  const parsed = dashboardStatsSchema.safeParse(body.data)
  if (!parsed.success) {
    throw new ApiRequestError({
      message: 'The dashboard response was not in the expected format.',
      status: response?.status ?? null,
      code: 'INVALID_API_RESPONSE',
    })
  }
  return parsed.data
}
