import { describe, expect, it } from 'vitest';

import {
  elementDiffSchema,
  elementSaveSchema,
  isTextKind,
  payloadSchemaFor,
  textFromPayload,
} from '@/lib/validators/element';

describe('payloadSchemaFor', () => {
  it('текстовые виды требуют непустой текст', () => {
    for (const kind of ['IDEA', 'PROMPT', 'EXTRA_DESC'] as const) {
      expect(payloadSchemaFor(kind).safeParse({ text: '  текст  ' }).success).toBe(true);
      expect(payloadSchemaFor(kind).safeParse({ text: '   ' }).success).toBe(false);
      expect(payloadSchemaFor(kind).safeParse({}).success).toBe(false);
    }
  });

  it('RESULT принимает attachmentIds и по умолчанию пустой массив', () => {
    const schema = payloadSchemaFor('RESULT');

    expect(schema.parse({ attachmentIds: ['a'] })).toEqual({ attachmentIds: ['a'] });
    expect(schema.safeParse({ attachmentIds: new Array(11).fill('x') }).success).toBe(false);
  });

  it('APP_AREA требует applicationAreaId', () => {
    expect(payloadSchemaFor('APP_AREA').safeParse({ applicationAreaId: 'area-1' }).success).toBe(
      true,
    );
    expect(payloadSchemaFor('APP_AREA').safeParse({}).success).toBe(false);
  });
});

describe('elementSaveSchema', () => {
  it('принимает промт без elementId', () => {
    const parsed = elementSaveSchema.parse({
      taskSlug: 'task-1',
      kind: 'PROMPT',
      payload: { text: 'промт' },
      comment: ' первая версия ',
    });

    expect(parsed.comment).toBe('первая версия');
  });

  it('ограничивает длину комментария', () => {
    expect(
      elementSaveSchema.safeParse({
        taskSlug: 'task-1',
        kind: 'IDEA',
        payload: { text: 'x' },
        comment: 'a'.repeat(201),
      }).success,
    ).toBe(false);
  });

  it('не принимает неизвестный вид элемента', () => {
    expect(
      elementSaveSchema.safeParse({ taskSlug: 't', kind: 'UNKNOWN', payload: { text: 'x' } })
        .success,
    ).toBe(false);
  });
});

describe('elementDiffSchema', () => {
  it('требует положительные номера ревизий', () => {
    expect(elementDiffSchema.safeParse({ elementId: 'e', from: 1, to: 2 }).success).toBe(true);
    expect(elementDiffSchema.safeParse({ elementId: 'e', from: 0, to: 2 }).success).toBe(false);
    expect(elementDiffSchema.safeParse({ elementId: 'e', from: 1 }).success).toBe(false);
  });
});

describe('textFromPayload / isTextKind', () => {
  it('достаёт текст из payload', () => {
    expect(textFromPayload({ text: 'привет' })).toBe('привет');
    expect(textFromPayload({ attachmentIds: [] })).toBeNull();
    expect(textFromPayload(null)).toBeNull();
    expect(textFromPayload('строка')).toBeNull();
    expect(textFromPayload([1, 2])).toBeNull();
  });

  it('определяет текстовые виды', () => {
    expect(isTextKind('IDEA')).toBe(true);
    expect(isTextKind('RESULT')).toBe(false);
  });
});
