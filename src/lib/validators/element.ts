import { z } from 'zod';

export const ELEMENT_KINDS = ['IDEA', 'PROMPT', 'RESULT', 'EXTRA_DESC', 'APP_AREA'] as const;
export type ElementKindValue = (typeof ELEMENT_KINDS)[number];

/** Виды элементов, содержимое которых — Markdown-текст. */
export const TEXT_ELEMENT_KINDS = ['IDEA', 'PROMPT', 'EXTRA_DESC'] as const;
export type TextElementKind = (typeof TEXT_ELEMENT_KINDS)[number];

export const MAX_TEXT_LENGTH = 50_000;
export const MAX_COMMENT_LENGTH = 200;
export const MAX_ATTACHMENTS_PER_REVISION = 10;

export const textPayloadSchema = z.object({
  text: z.string().trim().min(1, 'Текст не может быть пустым').max(MAX_TEXT_LENGTH),
});

export const resultPayloadSchema = z.object({
  attachmentIds: z.array(z.string().min(1)).max(MAX_ATTACHMENTS_PER_REVISION).default([]),
});

export const appAreaPayloadSchema = z.object({
  applicationAreaId: z.string().min(1),
});

export type TextPayload = z.infer<typeof textPayloadSchema>;
export type ResultPayload = z.infer<typeof resultPayloadSchema>;
export type AppAreaPayload = z.infer<typeof appAreaPayloadSchema>;
export type ElementPayload = TextPayload | ResultPayload | AppAreaPayload;

export function isTextKind(kind: ElementKindValue): kind is TextElementKind {
  return (TEXT_ELEMENT_KINDS as readonly string[]).includes(kind);
}

/** Схема payload по виду элемента (§4.2). */
export function payloadSchemaFor(kind: ElementKindValue): z.ZodTypeAny {
  switch (kind) {
    case 'IDEA':
    case 'PROMPT':
    case 'EXTRA_DESC':
      return textPayloadSchema;
    case 'RESULT':
      return resultPayloadSchema;
    case 'APP_AREA':
      return appAreaPayloadSchema;
  }
}

export const elementSaveSchema = z.object({
  taskSlug: z.string().trim().min(1),
  kind: z.enum(ELEMENT_KINDS),
  elementId: z.string().min(1).optional(),
  payload: z.unknown(),
  comment: z.string().trim().max(MAX_COMMENT_LENGTH).optional(),
});

export type ElementSaveInput = z.infer<typeof elementSaveSchema>;

export const elementListSchema = z.object({
  taskSlug: z.string().trim().min(1),
});

export const elementHistorySchema = z.object({
  elementId: z.string().min(1),
});

export const elementDiffSchema = z.object({
  elementId: z.string().min(1),
  from: z.number().int().min(1),
  to: z.number().int().min(1),
});

/** Достаёт список id вложений из payload ревизии RESULT. */
export function attachmentIdsFrom(payload: unknown): string[] {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return [];
  }

  const ids = (payload as { attachmentIds?: unknown }).attachmentIds;

  if (!Array.isArray(ids)) {
    return [];
  }

  return ids.filter((item): item is string => typeof item === 'string' && item !== '');
}

/** Достаёт текст из payload любой ревизии текстового элемента. */
export function textFromPayload(payload: unknown): string | null {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const text = (payload as { text?: unknown }).text;

  return typeof text === 'string' ? text : null;
}
