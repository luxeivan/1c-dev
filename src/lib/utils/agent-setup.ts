import type { AgentSetupItem } from '@/lib/validators/agent-setup';

/** JSON-список вложенных элементов настройки → массив (устойчиво к старым значениям). */
export function readSetupItems(value: unknown): AgentSetupItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      return [];
    }

    const record = item as { name?: unknown; url?: unknown };

    if (typeof record.name !== 'string' || record.name.trim() === '') {
      return [];
    }

    return [{ name: record.name, url: typeof record.url === 'string' ? record.url : '' }];
  });
}
