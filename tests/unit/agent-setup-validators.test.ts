import { describe, expect, it } from 'vitest';

import { readSetupItems } from '@/lib/utils/agent-setup';
import {
  agentSetupInputSchema,
  agentSetupListSchema,
  parseAgentSetupListParams,
} from '@/lib/validators/agent-setup';

describe('agentSetupListSchema', () => {
  it('подставляет значения по умолчанию', () => {
    expect(agentSetupListSchema.parse({})).toEqual({
      page: 1,
      pageSize: 20,
      sort: 'updatedAt',
      order: 'desc',
    });
  });

  it('парсит фильтры из query-строки', () => {
    expect(parseAgentSetupListParams({ search: ' Windows ', os: 'Windows 11' })).toEqual({
      page: 1,
      pageSize: 20,
      search: 'Windows',
      os: 'Windows 11',
      sort: 'updatedAt',
      order: 'desc',
    });
  });

  it('неверная сортировка сбрасывается, фильтры остаются', () => {
    const parsed = parseAgentSetupListParams({ sort: 'bad', os: 'Linux' });

    expect(parsed.sort).toBe('updatedAt');
    expect(parsed.os).toBe('Linux');
  });
});

describe('agentSetupInputSchema', () => {
  it('задаёт пустые значения по умолчанию', () => {
    expect(agentSetupInputSchema.parse({ title: 'Настройка' })).toEqual({
      title: 'Настройка',
      os: '',
      aiModel: '',
      integratorUrl: '',
      description: '',
      programs: [],
      skills: [],
      configFiles: [],
      isPublic: false,
    });
  });

  it('элемент списка требует наименование', () => {
    const parsed = agentSetupInputSchema.safeParse({
      title: 'Настройка',
      programs: [{ url: 'https://example.com' }],
    });

    expect(parsed.success).toBe(false);
  });
});

describe('readSetupItems', () => {
  it('отбрасывает некорректные строки JSON-списка', () => {
    expect(readSetupItems([{ name: 'A', url: 'u' }, { url: 'x' }, 'bad', null])).toEqual([
      { name: 'A', url: 'u' },
    ]);
  });

  it('для не-массива возвращает пустой список', () => {
    expect(readSetupItems(null)).toEqual([]);
  });
});
