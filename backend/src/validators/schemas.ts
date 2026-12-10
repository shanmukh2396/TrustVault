import { z } from 'zod';
import { AuditAction, SharePermission } from '../models';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character.');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
    email: z.string().trim().email('Please provide a valid email address.').max(254),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required.').max(254),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.').max(128),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().optional(),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  })
  .refine(
    (data) => data.confirmPassword === undefined || data.newPassword === data.confirmPassword,
    {
      message: 'Passwords do not match.',
      path: ['confirmPassword'],
    }
  );

export const uploadDocumentBodySchema = z.object({
  title: z.string().trim().min(1, 'Document title is required.').max(160),
  description: z.string().trim().max(1000).optional(),
});

export const objectIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid resource identifier.'),
});

export const shareParamsSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid document identifier.'),
  shareId: z.string().regex(objectIdRegex, 'Invalid share identifier.'),
});

export const createShareSchema = z.object({
  recipientEmail: z.string().trim().email('Valid recipient email is required.').max(254),
  permission: z.nativeEnum(SharePermission),
});

export const updateShareSchema = z.object({
  permission: z.nativeEnum(SharePermission),
});

export const userSearchQuerySchema = z.object({
  email: z.string().trim().min(3, 'Enter at least 3 characters to search.').max(100),
});

export const auditQuerySchema = z.object({
  action: z.nativeEnum(AuditAction).optional(),
  documentId: z.string().regex(objectIdRegex, 'Invalid document identifier.').optional(),
  search: z.string().trim().max(100).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});
