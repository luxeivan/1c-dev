/**
 * Перенос текстовых идей (элемент IDEA) в отдельную сущность «Идея».
 * Идемпотентно: обрабатывает только разработки без привязанной идеи.
 *
 * Запуск: `pnpm migrate:ideas`
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TRANSLIT: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};

function slugify(value: string): string {
  const latin = value
    .toLowerCase()
    .split('')
    .map((char) => TRANSLIT[char] ?? char)
    .join('');

  return latin
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function payloadText(payload: unknown): string {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return '';
  }

  const text = (payload as { text?: unknown }).text;

  return typeof text === 'string' ? text.trim() : '';
}

async function main(): Promise<void> {
  const tasks = await prisma.task.findMany({
    where: { ideaId: null, deletedAt: null },
    select: {
      id: true,
      title: true,
      slug: true,
      isPublic: true,
      authorId: true,
      elements: {
        where: { deletedAt: null, kind: 'IDEA' },
        select: {
          revisions: {
            orderBy: { revisionNumber: 'desc' },
            take: 1,
            select: { payload: true },
          },
        },
      },
    },
  });

  const takenSlugs = new Set(
    (await prisma.idea.findMany({ select: { slug: true } })).map((row) => row.slug),
  );

  let created = 0;

  for (const task of tasks) {
    const text = task.elements
      .map((element) => payloadText(element.revisions[0]?.payload ?? null))
      .filter((value) => value !== '')
      .join('\n\n');

    if (text === '') {
      continue;
    }

    const base = slugify(task.title) || `idea-${task.id.slice(0, 8)}`;
    let slug = base;
    let index = 2;

    while (takenSlugs.has(slug)) {
      slug = `${base}-${String(index)}`;
      index += 1;
    }

    takenSlugs.add(slug);

    const idea = await prisma.idea.create({
      data: {
        slug,
        title: task.title,
        description: text,
        isPublic: task.isPublic,
        status: task.isPublic ? 'DONE' : 'DRAFT',
        authorId: task.authorId,
      },
      select: { id: true },
    });

    await prisma.task.update({ where: { id: task.id }, data: { ideaId: idea.id } });
    created += 1;
  }

  console.warn(
    `Перенесено идей: ${String(created)} (из ${String(tasks.length)} разработок без идеи)`,
  );
}

void main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
