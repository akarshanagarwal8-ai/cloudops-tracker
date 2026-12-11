import { z } from 'zod';
import { AppError } from '../middleware/errorHandler.js';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
    message: 'Password must not exceed 72 UTF-8 bytes',
  });

const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: passwordSchema,
}).strict();

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Password is required')
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
      message: 'Password must not exceed 72 UTF-8 bytes',
    }),
}).strict();

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return next(new AppError(result.error.issues[0]?.message ?? 'Invalid request body', 400));
  }

  req.validatedBody = result.data;
  return next();
};
