import { describe, expect, it } from 'vitest'
import { incidentFormSchema } from '@/features/incidents/incidentFormSchema.js'

const validInput = {
  title: 'Cloud API issue',
  description: 'Requests are timing out in the primary region.',
  category: 'Application',
  priority: 'High',
}

describe('incident form validation', () => {
  it('trims text and enforces the backend title, description, category and priority contract', () => {
    expect(incidentFormSchema.parse({
      ...validInput,
      title: '  Valid title  ',
      description: '  A valid description  ',
    })).toMatchObject({ title: 'Valid title', description: 'A valid description' })

    expect(incidentFormSchema.safeParse({ ...validInput, title: 'four' }).success).toBe(false)
    expect(incidentFormSchema.safeParse({ ...validInput, title: 'x'.repeat(121) }).success).toBe(false)
    expect(incidentFormSchema.safeParse({ ...validInput, description: 'short' }).success).toBe(false)
    expect(incidentFormSchema.safeParse({ ...validInput, description: 'x'.repeat(2001) }).success).toBe(false)
    expect(incidentFormSchema.safeParse({ ...validInput, category: 'Unknown' }).success).toBe(false)
    expect(incidentFormSchema.safeParse({ ...validInput, priority: 'Urgent' }).success).toBe(false)
  })
})
