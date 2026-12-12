import { z } from 'zod'
import { INCIDENT_CATEGORIES, INCIDENT_PRIORITIES } from '@/features/incidents/incidentApi.js'

export const incidentFormSchema = z.object({
  title: z.string().trim()
    .min(5, 'Title must be at least 5 characters.')
    .max(120, 'Title must be 120 characters or fewer.'),
  description: z.string().trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(2000, 'Description must be 2,000 characters or fewer.'),
  category: z.enum(INCIDENT_CATEGORIES, { error: 'Choose a supported category.' }),
  priority: z.enum(INCIDENT_PRIORITIES, { error: 'Choose a supported priority.' }),
}).strict()

export const emptyIncidentForm = Object.freeze({
  title: '',
  description: '',
  category: 'Application',
  priority: 'Medium',
})
