import { describe, expect, it } from 'vitest'
import { loginSchema, registrationSchema } from '@/features/auth/authSchemas.js'
import { safePostLoginDestination } from '@/lib/navigation.js'

describe('authentication validation and navigation', () => {
  it('accepts exactly 72 UTF-8 password bytes and rejects longer input', () => {
    const base = { name: 'Ada', email: 'ada@example.com' }
    expect(registrationSchema.safeParse({ ...base, password: 'a'.repeat(72) }).success).toBe(true)
    expect(registrationSchema.safeParse({ ...base, password: 'a'.repeat(73) }).success).toBe(false)
    expect(registrationSchema.safeParse({ ...base, password: '\u{1F600}'.repeat(18) }).success).toBe(true)
    expect(registrationSchema.safeParse({ ...base, password: '\u{1F600}'.repeat(19) }).success).toBe(false)
  })

  it('enforces registration length and normalization while allowing backend-compatible login input', () => {
    expect(registrationSchema.parse({ name: ' Ada ', email: ' ADA@EXAMPLE.COM ', password: 'long-enough' }))
      .toEqual({ name: 'Ada', email: 'ada@example.com', password: 'long-enough' })
    expect(registrationSchema.safeParse({ name: '  ', email: 'ada@example.com', password: 'long-enough' }).success)
      .toBe(false)
    expect(loginSchema.parse({ email: ' ADA@EXAMPLE.COM ', password: 'x' }))
      .toEqual({ email: 'ada@example.com', password: 'x' })
  })

  it('allows only same-origin, non-authentication post-login destinations', () => {
    expect(safePostLoginDestination('/incidents?page=2#recent')).toBe('/incidents?page=2#recent')
    expect(safePostLoginDestination('//outside.example')).toBe('/dashboard')
    expect(safePostLoginDestination('https://outside.example')).toBe('/dashboard')
    expect(safePostLoginDestination('/login')).toBe('/dashboard')
  })
})
