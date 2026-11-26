import { diffLines, type DiffLine, type DiffSummary } from '@/lib/utils/diff';
import {
  attachmentIdsFrom,
  isTextKind,
  textFromPayload,
  type ElementKindValue,
} from '@/lib/validators/element';

export type VersionItemSnapshot = {
  elementId: string;
  kind: ElementKindValue;
  revisionNumber: number;
  payload: unknown;
  authorName: string;
  createdAt: string;
};

export type VersionDiffEntry =
  | { type: 'added'; elementId: string; kind: ElementKindValue; to: VersionItemSnapshot }
  | { type: 'removed'; elementId: string; kind: ElementKindValue; from: VersionItemSnapshot }
  | {
      type: 'changed';
      elementId: string;
      kind: ElementKindValue;
      from: VersionItemSnapshot;
      to: VersionItemSnapshot;
      lines: DiffLine[];
      summary: DiffSummary;
    }
  | {
      type: 'unchanged';
      elementId: string;
      kind: ElementKindValue;
      from: VersionItemSnapshot;
      to: VersionItemSnapshot;
    };

/** Сравнимое содержимое ревизии: текст, состав файлов или область применения. */
export function contentOf(kind: ElementKindValue, payload: unknown): string {
  if (isTextKind(kind)) {
    return textFromPayload(payload) ?? '';
  }

  if (kind === 'RESULT') {
    return [...attachmentIdsFrom(payload)].sort().join('\n');
  }

  if (payload !== null && typeof payload === 'object' && !Array.isArray(payload)) {
    const areaId = (payload as { applicationAreaId?: unknown }).applicationAreaId;

    return typeof areaId === 'string' ? areaId : '';
  }

  return '';
}

/**
 * Сравнение двух снимков версий (§4.3 п.6): по элементам — добавлены/удалены/изменены.
 * Для текстовых элементов дополнительно считается построчный diff.
 */
export function diffVersionItems(
  fromItems: readonly VersionItemSnapshot[],
  toItems: readonly VersionItemSnapshot[],
): VersionDiffEntry[] {
  const fromById = new Map(fromItems.map((item) => [item.elementId, item]));
  const toById = new Map(toItems.map((item) => [item.elementId, item]));
  const ids = [...new Set([...fromById.keys(), ...toById.keys()])].sort();

  const entries: VersionDiffEntry[] = [];

  for (const elementId of ids) {
    const from = fromById.get(elementId);
    const to = toById.get(elementId);

    if (from !== undefined && to === undefined) {
      entries.push({ type: 'removed', elementId, kind: from.kind, from });

      continue;
    }

    if (from === undefined && to !== undefined) {
      entries.push({ type: 'added', elementId, kind: to.kind, to });

      continue;
    }

    if (from === undefined || to === undefined) {
      continue;
    }

    const before = contentOf(from.kind, from.payload);
    const after = contentOf(to.kind, to.payload);

    if (before === after) {
      entries.push({ type: 'unchanged', elementId, kind: from.kind, from, to });

      continue;
    }

    const result = diffLines(before, after);

    entries.push({
      type: 'changed',
      elementId,
      kind: from.kind,
      from,
      to,
      lines: isTextKind(from.kind) ? result.lines : [],
      summary: result.summary,
    });
  }

  return entries;
}
