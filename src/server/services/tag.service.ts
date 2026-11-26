import type { z } from 'zod';

import { slugify, uniqueSlug } from '@/lib/utils/slug';
import type { tagInputSchema } from '@/lib/validators/admin';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

type TagInput = z.infer<typeof tagInputSchema>;

export type TagInfo = { id: string; name: string; slug: string; taskCount: number };

export async function listTagsForAdmin(): Promise<TagInfo[]> {
  const tags = await prisma.tag.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, slug: true, _count: { select: { tasks: true } } },
  });

  return tags.map((tag) => ({
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    taskCount: tag._count.tasks,
  }));
}

export async function saveTag(input: TagInput): Promise<{ id: string; slug: string }> {
  const existing =
    input.id === undefined
      ? null
      : await prisma.tag.findUnique({
          where: { id: input.id },
          select: { id: true, name: true, slug: true },
        });

  if (input.id !== undefined && existing === null) {
    throw new AppError('NOT_FOUND', 'Тег не найден');
  }

  const base = slugify(input.name);
  const all = await prisma.tag.findMany({
    where: { slug: { startsWith: base } },
    select: { id: true, slug: true },
  });
  const taken = new Set(all.filter((row) => row.id !== input.id).map((row) => row.slug));
  const slug =
    existing !== null && existing.name === input.name
      ? existing.slug
      : uniqueSlug(input.name, (candidate) => taken.has(candidate));

  const clash = await prisma.tag.findUnique({ where: { name: input.name }, select: { id: true } });

  if (clash !== null && clash.id !== input.id) {
    throw new AppError('VALIDATION', 'Тег с таким названием уже есть');
  }

  if (existing === null) {
    return prisma.tag.create({
      data: { name: input.name, slug },
      select: { id: true, slug: true },
    });
  }

  return prisma.tag.update({
    where: { id: existing.id },
    data: { name: input.name, slug },
    select: { id: true, slug: true },
  });
}

export async function deleteTag(id: string): Promise<{ id: string }> {
  const tag = await prisma.tag.findUnique({ where: { id }, select: { id: true } });

  if (tag === null) {
    throw new AppError('NOT_FOUND', 'Тег не найден');
  }

  await prisma.tag.delete({ where: { id: tag.id } });

  return { id: tag.id };
}
