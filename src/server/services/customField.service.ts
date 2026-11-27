import { Prisma, type CustomField, type CustomFieldType } from '@prisma/client';

import { slugify, uniqueSlug } from '@/lib/utils/slug';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { writeAuditLog } from '@/server/services/audit.service';
import {
  requireEntityForEdit,
  requireEntityForView,
  type EntityKindValue,
} from '@/server/services/entity-access';
import type { ActionUser } from '@/server/services/task.service';

export type CustomFieldInfo = {
  id: string;
  entityType: EntityKindValue;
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

function readOptions(options: Prisma.JsonValue): string[] {
  if (!Array.isArray(options)) {
    return [];
  }

  return options.filter((item): item is string => typeof item === 'string');
}

export function toFieldInfo(field: CustomField): CustomFieldInfo {
  return {
    id: field.id,
    entityType: field.entityType,
    name: field.name,
    slug: field.slug,
    type: field.type,
    options: readOptions(field.options),
    isRequired: field.isRequired,
    sortOrder: field.sortOrder,
  };
}

/** Все доп. поля (админка): по всем областям применения. */
export async function listAllCustomFields(): Promise<CustomFieldInfo[]> {
  const fields = await prisma.customField.findMany({
    orderBy: [{ entityType: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
  });

  return fields.map(toFieldInfo);
}

export async function listCustomFields(
  entityType: EntityKindValue = 'TASK',
): Promise<CustomFieldInfo[]> {
  const fields = await prisma.customField.findMany({
    where: { entityType },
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

/** Значения кастомных полей сущности. */
export async function getEntityCustomValues(
  entityType: EntityKindValue,
  entitySlug: string,
  viewer: ActionUser | null,
): Promise<CustomFieldValueInfo[]> {
  const entity = await requireEntityForView(entityType, entitySlug, viewer);

  const fields = await prisma.customField.findMany({
    where: { entityType },
    select: { id: true },
  });

  if (fields.length === 0) {
    return [];
  }

  const values = await prisma.customFieldValue.findMany({
    where: {
      entityType,
      entityId: entity.id,
      customFieldId: { in: fields.map((field) => field.id) },
    },
    select: { customFieldId: true, value: true },
  });

  return values.map((value) => ({ customFieldId: value.customFieldId, value: value.value }));
}

/** Значения кастомных полей разработки. */
export function getTaskCustomValues(
  taskSlug: string,
  viewer: ActionUser | null,
): Promise<CustomFieldValueInfo[]> {
  return getEntityCustomValues('TASK', taskSlug, viewer);
}

/** Сохранение значений: пустые удаляются, остальные upsert-ятся. */
export async function setEntityCustomValues(
  entityType: EntityKindValue,
  entitySlug: string,
  values: { customFieldId: string; value: unknown }[],
  user: ActionUser,
): Promise<CustomFieldValueInfo[]> {
  const entity = await requireEntityForEdit(entityType, entitySlug, user);

  const fields = await prisma.customField.findMany({ where: { entityType } });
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
      where: {
        entityType,
        entityId: entity.id,
        customFieldId: { in: toDelete },
      },
    }),
    ...prepared.map((item) =>
      prisma.customFieldValue.upsert({
        where: {
          customFieldId_entityType_entityId: {
            customFieldId: item.customFieldId,
            entityType,
            entityId: entity.id,
          },
        },
        create: {
          customFieldId: item.customFieldId,
          entityType,
          entityId: entity.id,
          value: item.value,
        },
        update: { value: item.value },
      }),
    ),
    entityType === 'TASK'
      ? prisma.task.update({ where: { id: entity.id }, data: { updatedAt: new Date() } })
      : prisma.idea.update({ where: { id: entity.id }, data: { updatedAt: new Date() } }),
  ]);

  await writeAuditLog({
    userId: user.id,
    entityType: 'CustomFieldValue',
    entityId: entity.id,
    action: 'UPDATE',
    payload: {
      entityType,
      entitySlug: entity.slug,
      fields: prepared.map((item) => item.customFieldId),
    },
  });

  return getEntityCustomValues(entityType, entity.slug, user);
}

/** Сохранение значений доп. полей разработки (совместимый вызов). */
export function setTaskCustomValues(
  taskSlug: string,
  values: { customFieldId: string; value: unknown }[],
  user: ActionUser,
): Promise<CustomFieldValueInfo[]> {
  return setEntityCustomValues('TASK', taskSlug, values, user);
}

type CustomFieldInput = {
  id?: string;
  entityType?: EntityKindValue;
  name: string;
  type: CustomFieldType;
  options: string[];
  isRequired: boolean;
  sortOrder: number;
};

function uniqueSlugForField(
  name: string,
  existing: { id: string; slug: string }[],
  id?: string,
): string {
  const taken = new Set(existing.filter((row) => row.id !== id).map((row) => row.slug));

  return uniqueSlug(name, (candidate) => taken.has(candidate));
}

/** Создание/правка кастомного поля (§5.4 — только админ). */
export async function saveCustomField(input: CustomFieldInput): Promise<CustomFieldInfo> {
  const all = await prisma.customField.findMany({ select: { id: true, slug: true, name: true } });
  const existing = input.id === undefined ? null : (all.find((row) => row.id === input.id) ?? null);

  if (input.id !== undefined && existing === null) {
    throw new AppError('NOT_FOUND', 'Кастомное поле не найдено');
  }

  const slug =
    existing !== null && existing.name === input.name
      ? (all.find((row) => row.id === existing.id)?.slug ?? slugify(input.name))
      : uniqueSlugForField(input.name, all, input.id);

  const clash = await prisma.customField.findUnique({ where: { slug }, select: { id: true } });

  if (clash !== null && clash.id !== input.id) {
    throw new AppError('VALIDATION', 'Поле с таким названием уже есть');
  }

  const data = {
    entityType: input.entityType ?? 'TASK',
    name: input.name,
    type: input.type,
    options: input.type === 'SELECT' ? input.options : Prisma.JsonNull,
    isRequired: input.isRequired,
    sortOrder: input.sortOrder,
  };

  if (existing === null) {
    const created = await prisma.customField.create({ data: { ...data, slug } });

    return toFieldInfo(created);
  }

  const updated = await prisma.customField.update({
    where: { id: existing.id },
    data: { ...data, slug },
  });

  return toFieldInfo(updated);
}

export async function deleteCustomField(id: string): Promise<{ id: string }> {
  const field = await prisma.customField.findUnique({ where: { id }, select: { id: true } });

  if (field === null) {
    throw new AppError('NOT_FOUND', 'Кастомное поле не найдено');
  }

  await prisma.customField.delete({ where: { id: field.id } });

  return { id: field.id };
}
