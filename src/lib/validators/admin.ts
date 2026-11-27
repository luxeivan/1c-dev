import { z } from 'zod';

import { CUSTOM_FIELD_TYPES } from '@/lib/validators/task-extras';

const id = z.string().min(1).max(40);
const page = z.coerce.number().int().min(1).max(10_000).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(20);

export const adminUserListSchema = z.object({
  page,
  pageSize,
  search: z.string().trim().max(120).optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
  state: z.enum(['all', 'active', 'inactive', 'deleted']).default('all'),
});

export const adminSetRoleSchema = z.object({
  userId: id,
  role: z.enum(['USER', 'ADMIN']),
});

export const adminSetActiveSchema = z.object({
  userId: id,
  isActive: z.boolean(),
});

export const adminTaskListSchema = z.object({
  page,
  pageSize,
  deleted: z.enum(['all', 'only', 'none']).default('all'),
  search: z.string().trim().max(120).optional(),
});

export const categoryInputSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2).max(120),
  parentId: id.nullish(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const tagInputSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2).max(60),
});

export const applicationAreaReviewSchema = z.object({
  id: id,
  isApproved: z.boolean(),
});

export const customFieldInputSchema = z
  .object({
    id: id.optional(),
    entityType: z.enum(['TASK', 'IDEA', 'AGENT_SETUP']).default('TASK'),
    name: z.string().trim().min(2).max(120),
    type: z.enum(CUSTOM_FIELD_TYPES),
    options: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
    isRequired: z.boolean().default(false),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  })
  .superRefine((value, ctx) => {
    if (value.type === 'SELECT' && value.options.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Для типа «Выбор» нужен хотя бы один вариант',
      });
    }

    if (value.type !== 'SELECT' && value.options.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Варианты допустимы только для типа «Выбор»',
      });
    }
  });

export const removeByIdSchema = z.object({ id });

export const settingsSchema = z.object({
  maxUploadSizeMb: z.coerce.number().int().min(1).max(2048),
  allowedExtensions: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9]{1,12}$/, 'Расширение — латиница/цифры без точки'),
    )
    .min(1)
    .max(60),
});

export type SettingsInput = z.infer<typeof settingsSchema>;

export const auditListSchema = z.object({
  page,
  pageSize,
  entityType: z.string().trim().max(60).optional(),
  action: z
    .enum([
      'CREATE',
      'UPDATE',
      'DELETE',
      'RESTORE',
      'LOGIN',
      'LOGOUT',
      'PUBLISH',
      'UNPUBLISH',
      'VERSION_CREATE',
      'VERSION_ROLLBACK',
    ])
    .optional(),
  userId: id.optional(),
});

export type AdminUserListInput = z.infer<typeof adminUserListSchema>;
export type AdminTaskListInput = z.infer<typeof adminTaskListSchema>;
export type AuditListInput = z.infer<typeof auditListSchema>;
