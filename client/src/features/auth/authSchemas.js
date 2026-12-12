import { z } from 'zod'

const utf8Length = (value) => new TextEncoder().encode(value).length

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .max(254, 'Email must be 254 characters or fewer.')
  .email('Enter a valid email address.')

const registrationPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .refine((value) => utf8Length(value) <= 72, 'Password must not exceed 72 UTF-8 bytes.')

const loginPasswordSchema = z
  .string()
  .min(1, 'Password is required.')
  .refine((value) => utf8Length(value) <= 72, 'Password must not exceed 72 UTF-8 bytes.')

export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
}).strict()

export const registrationSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100, 'Name must be 100 characters or fewer.'),
  email: emailSchema,
  password: registrationPasswordSchema,
}).strict()
