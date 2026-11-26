import type { z } from 'zod';

import { slugify, uniqueSlug } from '@/lib/utils/slug';
import type { categoryInputSchema } from '@/lib/validators/admin';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

type CategoryInput = z.infer<typeof categoryInputSchema>;

export type CategoryInfo = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  taskCount: number;
};

async function makeSlug(name: string, excludeId?: string): Promise<string> {
  const base = slugify(name);
  const existing = await prisma.category.findMany({
    where: { slug: { startsWith: base } },
    select: { id: true, slug: true },
  });
  const taken = new Set(existing.filter((row) => row.id !== excludeId).map((row) => row.slug));

  return uniqueSlug(name, (candidate) => taken.has(candidate));
}

export async function listCategoriesForAdmin(): Promise<CategoryInfo[]> {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      slug: true,
      parentId: true,
      sortOrder: true,
      _count: { select: { tasks: true } },
    },
  });

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    parentId: category.parentId,
    sortOrder: category.sortOrder,
    taskCount: category._count.tasks,
  }));
}

export async function saveCategory(input: CategoryInput): Promise<{ id: string; slug: string }> {
  if (input.parentId !== null && input.parentId !== undefined && input.parentId === input.id) {
    throw new AppError('VALIDATION', 'Категория не может быть родителем самой себе');
  }

  if (input.id === undefined) {
    const slug = await makeSlug(input.name);

    const created = await prisma.category.create({
      data: {
        name: input.name,
        slug,
        parentId: input.parentId ?? null,
        sortOrder: input.sortOrder,
      },
      select: { id: true, slug: true },
    });

    return created;
  }

  const existing = await prisma.category.findUnique({ where: { id: input.id } });

  if (existing === null) {
    throw new AppError('NOT_FOUND', 'Категория не найдена');
  }

  const slug =
    existing.name === input.name ? existing.slug : await makeSlug(input.name, existing.id);

  const updated = await prisma.category.update({
    where: { id: existing.id },
    data: {
      name: input.name,
      slug,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder,
    },
    select: { id: true, slug: true },
  });

  return updated;
}

export async function deleteCategory(id: string): Promise<{ id: string }> {
  const category = await prisma.category.findUnique({ where: { id }, select: { id: true } });

  if (category === null) {
    throw new AppError('NOT_FOUND', 'Категория не найдена');
  }

  await prisma.category.delete({ where: { id: category.id } });

  return { id: category.id };
}
