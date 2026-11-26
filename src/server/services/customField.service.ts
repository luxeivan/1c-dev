import type { CustomField, CustomFieldType, Prisma } from '@prisma/client';

import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { canEditTask, canViewTask } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

export type CustomFieldInfo = {
  id: string;
  name: string;
  slug: string;
  type: CustomFieldType;
  options: string[];
  isRequired: boolean;
  sortOrder: number;
};

export type CustomFieldValueInfo = {
  customFieldId: string;
  value: unknown;
};

const TASK_ACCESS_SELECT = {
  id: true,
  slug: true,
  authorId: true,
  isPublic: true,
  status: true,
  deletedAt: true,
} as const;

function readOptions(options: Prisma.JsonValue): string[] {
  if (!Array.isArray(options)) {
    return [];
  }

  return options.filter((item): item is string => typeof item === 'string');
}

export function toFieldInfo(field: CustomField): CustomFieldInfo {
  return {
    id: field.id,
    name: field.name,
    slug: field.slug,
    type: field.type,
    options: readOptions(field.options),
    isRequired: field.isRequired,
    sortOrder: field.sortOrder,
  };
}

export async function listCustomFields(): Promise<CustomFieldInfo[]> {
  const fields = await prisma.customField.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });

  return fields.map(toFieldInfo);
}

/**
 * Приводит значение к типу поля (§4.2 CustomFieldType).
 * `null`/пустая строка означают «значение не задано».
 */
export function coerceValue(
  field: CustomFieldInfo,
  raw: unknown,
): { ok: true; value: unknown } | { ok: false; reason: string } {
  if (raw === null || raw === undefined || raw === '') {
    if (field.isRequired) {
      return { ok: false, reason: `Поле «${field.name}» обязательно` };
    }

    return { ok: true, value: null };
  }

  switch (field.type) {
    case 'TEXT': {
      const value = typeof raw === 'string' ? raw.trim() : '';

      return value === '' ? { ok: true, value: null } : { ok: true, value: value.slice(0, 5000) };
    }
    case 'NUMBER': {
      const value =
        typeof raw === 'number'
          ? raw
          : typeof raw === 'string'
            ? Number(raw.replace(',', '.'))
            : Number.NaN;

      return Number.isFinite(value)
        ? { ok: true, value }
        : { ok: false, reason: `Поле «${field.name}»: ожидается число` };
    }
    case 'DATE': {
      const value = typeof raw === 'string' ? raw : '';

      return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
        ? { ok: true, value }
        : { ok: false, reason: `Поле «${field.name}»: ожидается дата ГГГГ-ММ-ДД` };
    }
    case 'SELECT': {
      const value = typeof raw === 'string' ? raw : '';

      return field.options.includes(value)
        ? { ok: true, value }
        : { ok: false, reason: `Поле «${field.name}»: значение не из списка` };
    }
    case 'BOOLEAN': {
      if (typeof raw === 'boolean') {
        return { ok: true, value: raw };
      }

      return { ok: false, reason: `Поле «${field.name}»: ожидается да/нет` };
    }
  }
}

/** Значения кастомных полей задачи. */
export async function getTaskCustomValues(
  taskSlug: string,
  viewer: ActionUser | null,
): Promise<CustomFieldValueInfo[]> {
  const task = await prisma.task.findUnique({
    where: { slug: taskSlug },
    select: TASK_ACCESS_SELECT,
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Задача не найдена');
  }

  if (!canViewTask(viewer, task)) {
    throw new AppError('FORBIDDEN', 'Задача недоступна');
  }

  const values = await prisma.customFieldValue.findMany({
    where: { taskId: task.id },
    select: { customFieldId: true, value: true },
  });

  return values.map((value) => ({ customFieldId: value.customFieldId, value: value.value }));
}

/** Сохранение значений: пустые удаляются, остальные upsert-ятся. */
export async function setTaskCustomValues(
  taskSlug: string,
  values: { customFieldId: string; value: unknown }[],
  user: ActionUser,
): Promise<CustomFieldValueInfo[]> {
  const task = await prisma.task.findUnique({
    where: { slug: taskSlug },
    select: TASK_ACCESS_SELECT,
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Задача не найдена');
  }

  if (!canEditTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на редактирование задачи');
  }

  const fields = await prisma.customField.findMany();
  const fieldsById = new Map(fields.map((field) => [field.id, toFieldInfo(field)]));
  const prepared: { customFieldId: string; value: Prisma.InputJsonValue }[] = [];
  const toDelete: string[] = [];

  for (const item of values) {
    const field = fieldsById.get(item.customFieldId);

    if (field === undefined) {
      throw new AppError('VALIDATION', 'Кастомное поле не найдено');
    }

    const coerced = coerceValue(field, item.value);

    if (!coerced.ok) {
      throw new AppError('VALIDATION', coerced.reason);
    }

    if (coerced.value === null) {
      toDelete.push(field.id);

      continue;
    }

    prepared.push({ customFieldId: field.id, value: coerced.value as Prisma.InputJsonValue });
  }

  await prisma.$transaction([
    prisma.customFieldValue.deleteMany({
      where: { taskId: task.id, customFieldId: { in: toDelete } },
    }),
    ...prepared.map((item) =>
      prisma.customFieldValue.upsert({
        where: {
          customFieldId_taskId: { customFieldId: item.customFieldId, taskId: task.id },
        },
        create: { customFieldId: item.customFieldId, taskId: task.id, value: item.value },
        update: { value: item.value },
      }),
    ),
    prisma.task.update({ where: { id: task.id }, data: { updatedAt: new Date() } }),
  ]);

  await writeAuditLog({
    userId: user.id,
    entityType: 'CustomFieldValue',
    entityId: task.id,
    action: 'UPDATE',
    payload: { taskSlug: task.slug, fields: prepared.map((item) => item.customFieldId) },
  });

  return getTaskCustomValues(taskSlug, user);
}
