/* eslint-disable no-console */
// Сид: админ, справочники и одна демо-задача.
// Запуск: pnpm prisma:seed (или `prisma db seed`).
// Идемпотентен: повторный запуск обновляет справочники и не плодит дубли.

import {
  CustomFieldType,
  ElementKind,
  LinkType,
  PrismaClient,
  Role,
  TaskStatus,
} from '@prisma/client';
import { argon2id, hash } from 'argon2';

import { payloadChecksum } from '../src/lib/utils/checksum';
import { slugify } from '../src/lib/utils/slug';

const prisma = new PrismaClient();

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'change-me-too';
const ADMIN_NAME = process.env.SEED_ADMIN_NAME ?? 'Администратор';

const CATEGORIES = ['Обработки', 'Отчёты', 'Интеграции'] as const;

const TAGS = ['ии-агент', 'обработка', 'rest-api'] as const;

const APPLICATION_AREAS = [
  'Бухгалтерия',
  'Склад',
  'Продажи',
  'Зарплата и кадры',
  'Управление проектами',
] as const;

async function seedAdmin() {
  const passwordHash = await hash(ADMIN_PASSWORD, { type: argon2id });

  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { role: Role.ADMIN, isActive: true, passwordHash },
    create: {
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  console.log(`✓ админ: ${admin.email}`);

  return admin;
}

async function seedCategories() {
  for (const [index, name] of CATEGORIES.entries()) {
    const slug = slugify(name);

    await prisma.category.upsert({
      where: { slug },
      update: { name, sortOrder: index },
      create: { name, slug, sortOrder: index },
    });
  }

  console.log(`✓ категории: ${CATEGORIES.length}`);
}

async function seedTags() {
  for (const name of TAGS) {
    const slug = slugify(name);

    await prisma.tag.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
    });
  }

  console.log(`✓ теги: ${TAGS.length}`);
}

async function seedApplicationAreas(adminId: string) {
  for (const name of APPLICATION_AREAS) {
    const slug = slugify(name);

    await prisma.applicationArea.upsert({
      where: { slug },
      update: { name, isApproved: true },
      create: { name, slug, isApproved: true, createdById: adminId },
    });
  }

  console.log(`✓ области применения: ${APPLICATION_AREAS.length}`);
}

type SeedCustomField = {
  name: string;
  slug: string;
  type: CustomFieldType;
  options?: readonly string[];
  isRequired: boolean;
  sortOrder: number;
};

const CUSTOM_FIELDS: readonly SeedCustomField[] = [
  {
    name: 'Сложность',
    slug: 'slozhnost',
    type: CustomFieldType.SELECT,
    options: ['Простая', 'Средняя', 'Сложная'],
    isRequired: false,
    sortOrder: 1,
  },
  {
    name: 'Платформа',
    slug: 'platforma',
    type: CustomFieldType.SELECT,
    options: ['УТ 11', 'ЗУП 3.1', 'ERP 2', 'Не зависит'],
    isRequired: false,
    sortOrder: 2,
  },
  {
    name: 'Готово к внедрению',
    slug: 'gotovo-k-vnedreniyu',
    type: CustomFieldType.BOOLEAN,
    isRequired: false,
    sortOrder: 3,
  },
];

function fieldData(field: SeedCustomField) {
  return {
    name: field.name,
    type: field.type,
    isRequired: field.isRequired,
    sortOrder: field.sortOrder,
    ...(field.options === undefined ? {} : { options: [...field.options] }),
  };
}

async function seedCustomFields() {
  for (const field of CUSTOM_FIELDS) {
    await prisma.customField.upsert({
      where: { slug: field.slug },
      update: fieldData(field),
      create: { slug: field.slug, ...fieldData(field) },
    });
  }

  console.log(`✓ кастомные поля: ${CUSTOM_FIELDS.length}`);
}

async function seedDemoTask(authorId: string) {
  const slug = 'demo-zagruzka-fajlov-cherez-ai-agenta';
  const title = 'Демо: загрузка файлов через ИИ-агента';

  const category = await prisma.category.findUnique({ where: { slug: slugify('Обработки') } });

  const task = await prisma.task.upsert({
    where: { slug },
    update: { categoryId: category?.id ?? null },
    create: {
      slug,
      title,
      status: TaskStatus.DONE,
      isPublic: true,
      authorId,
      categoryId: category?.id ?? null,
    },
  });

  const elements: { kind: ElementKind; text: string; sortOrder: number }[] = [
    {
      kind: ElementKind.IDEA,
      sortOrder: 0,
      text: '# Идея\n\nАвтоматизировать загрузку архивов расширений в каталог через ИИ-агента.',
    },
    {
      kind: ElementKind.PROMPT,
      sortOrder: 1,
      text: '# Промт\n\nСгенерируй обработку 1С, которая читает список файлов из каталога и складывает их в справочник.',
    },
    {
      kind: ElementKind.EXTRA_DESC,
      sortOrder: 2,
      text: 'Демо-описание: задача создана сидом этапа 1.',
    },
  ];

  for (const elementSpec of elements) {
    const existing = await prisma.element.findFirst({
      where: { taskId: task.id, kind: elementSpec.kind },
    });

    const element =
      existing ??
      (await prisma.element.create({
        data: { taskId: task.id, kind: elementSpec.kind, sortOrder: elementSpec.sortOrder },
      }));

    const payload = { text: elementSpec.text };
    const revisionChecksum = payloadChecksum(payload);

    const revisionExists = await prisma.elementRevision.findFirst({
      where: { elementId: element.id, checksum: revisionChecksum },
    });

    if (revisionExists === null) {
      await prisma.elementRevision.create({
        data: {
          elementId: element.id,
          revisionNumber: 1,
          payload,
          checksum: revisionChecksum,
          authorId,
          comment: 'Первичная ревизия (сид)',
        },
      });
    }
  }

  const tag = await prisma.tag.findUnique({ where: { slug: slugify('ии-агент') } });

  if (tag !== null) {
    await prisma.taskTag.upsert({
      where: { taskId_tagId: { taskId: task.id, tagId: tag.id } },
      update: {},
      create: { taskId: task.id, tagId: tag.id },
    });
  }

  const linkExists = await prisma.link.findFirst({
    where: { taskId: task.id, url: 'https://github.com/example/1c-upload-agent' },
  });

  if (linkExists === null) {
    await prisma.link.create({
      data: {
        taskId: task.id,
        url: 'https://github.com/example/1c-upload-agent',
        label: 'Репозиторий',
        type: LinkType.GIT,
      },
    });
  }

  console.log(`✓ демо-задача: /tasks/${task.slug}`);
}

async function main() {
  console.log('Сид каталога 1С-разработок…');

  const admin = await seedAdmin();

  await seedCategories();
  await seedTags();
  await seedApplicationAreas(admin.id);
  await seedCustomFields();
  await seedDemoTask(admin.id);

  console.log('Готово.');
}

main()
  .catch((error: unknown) => {
    console.error('Сид завершился ошибкой:', error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
