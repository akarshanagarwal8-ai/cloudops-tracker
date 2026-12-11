import { z } from 'zod';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
} from '../constants/incident.constants.js';

const titleSchema = z.string().trim().min(5).max(120);
const descriptionSchema = z.string().trim().min(10).max(2000);

export const createIncidentSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema,
    category: z.enum(INCIDENT_CATEGORIES),
    priority: z.enum(INCIDENT_PRIORITIES),
  })
  .strict();

export const updateIncidentMetadataSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    category: z.enum(INCIDENT_CATEGORIES).optional(),
    priority: z.enum(INCIDENT_PRIORITIES).optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one supported incident field is required',
  });

export const updateIncidentStatusSchema = z
  .object({
    status: z.enum(INCIDENT_STATUSES),
    resolutionNotes: z.string().trim().max(2000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.status === 'Resolved' && !value.resolutionNotes) {
      context.addIssue({
        code: 'custom',
        path: ['resolutionNotes'],
        message: 'Resolution notes are required when resolving an incident',
      });
    }

    if (value.status !== 'Resolved' && value.resolutionNotes !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['resolutionNotes'],
        message: 'Resolution notes are only accepted when resolving an incident',
      });
    }
  });

export const incidentIdParamSchema = z
  .object({
    id: z.string().regex(/^[\da-f]{24}$/i, 'Incident ID must be a 24-character hexadecimal ObjectId'),
  })
  .strict();

const positiveIntegerQuery = (maximum) =>
  z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(maximum));

export const listIncidentsQuerySchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(100)
      .optional()
      .transform((value) => value || undefined),
    status: z.enum(INCIDENT_STATUSES).optional(),
    priority: z.enum(INCIDENT_PRIORITIES).optional(),
    category: z.enum(INCIDENT_CATEGORIES).optional(),
    page: positiveIntegerQuery(10000).optional().transform((value) => value ?? 1),
    limit: positiveIntegerQuery(100).optional().transform((value) => value ?? 20),
    sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'priority']).optional().default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  })
  .strict();
