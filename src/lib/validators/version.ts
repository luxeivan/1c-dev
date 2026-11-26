import { z } from 'zod';

const versionItemSchema = z.object({
  elementId: z.string().min(1),
  revisionNumber: z.number().int().min(1),
});

export const versionCreateSchema = z.object({
  taskSlug: z.string().trim().min(1),
  label: z.string().trim().max(120).optional(),
  comment: z.string().trim().max(2000).optional(),
  isDraft: z.boolean().default(true),
  items: z.array(versionItemSchema).min(1, 'Выберите хотя бы один элемент').max(100),
});

export type VersionCreateInput = z.infer<typeof versionCreateSchema>;

export const versionUpdateSchema = z.object({
  versionId: z.string().min(1),
  label: z.string().trim().max(120).optional(),
  comment: z.string().trim().max(2000).optional(),
  items: z.array(versionItemSchema).min(1).max(100).optional(),
});

export const versionPublishSchema = z.object({ versionId: z.string().min(1) });

export const versionRollbackSchema = z.object({ versionId: z.string().min(1) });

export const versionIdSchema = z.object({ versionId: z.string().min(1) });

export const versionListSchema = z.object({ taskSlug: z.string().trim().min(1) });

export const versionDiffSchema = z.object({
  fromVersionId: z.string().min(1),
  toVersionId: z.string().min(1),
});
