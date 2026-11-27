import { adminTaskListSchema } from '@/lib/validators/admin';
import {
  taskCreateSchema,
  taskDeleteSchema,
  taskListSchema,
  taskSlugSchema,
  taskUpdateSchema,
} from '@/lib/validators/task';
import { canEditTask } from '@/server/middleware/rbac';
import {
  buildTaskOrderBy,
  buildTaskWhere,
  TASK_LIST_SELECT,
  toTaskListItem,
} from '@/server/services/task.mapper';
import {
  createTask,
  getTaskForViewer,
  listTaskAuthors,
  payloadText,
  restoreTask,
  softDeleteTask,
  updateTask,
} from '@/server/services/task.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

export const taskRouter = router({
  /** Список разработок с серверной пагинацией, сортировкой и фильтрами (§5.1, §6). */
  list: publicProcedure.input(taskListSchema).query(async ({ ctx, input }) => {
    const viewer = viewerOf(ctx.session);
    const where = buildTaskWhere(viewer, input);

    const [rows, total] = await Promise.all([
      ctx.db.task.findMany({
        where,
        orderBy: buildTaskOrderBy(input.sort, input.order),
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
        select: TASK_LIST_SELECT,
      }),
      ctx.db.task.count({ where }),
    ]);

    return {
      items: rows.map((row) => toTaskListItem(row, viewer)),
      total,
      page: input.page,
      pageSize: input.pageSize,
    };
  }),

  /** Авторы видимых разработок — для фильтра по автору. */
  authors: publicProcedure.query(async ({ ctx }) => {
    try {
      return await listTaskAuthors(viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Все разработки, включая soft-deleted (админка §5.4). */
  adminList: adminProcedure.input(adminTaskListSchema).query(async ({ ctx, input }) => {
    const where: {
      deletedAt?: null | { not: null };
      OR?: { title: { contains: string; mode: 'insensitive' } }[];
    } = {};

    if (input.deleted === 'only') {
      where.deletedAt = { not: null };
    } else if (input.deleted === 'none') {
      where.deletedAt = null;
    }

    if (input.search !== undefined && input.search !== '') {
      where.OR = [{ title: { contains: input.search, mode: 'insensitive' } }];
    }

    const [rows, total] = await Promise.all([
      ctx.db.task.findMany({
        where,
        orderBy: [{ deletedAt: 'desc' }, { updatedAt: 'desc' }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          isPublic: true,
          deletedAt: true,
          createdAt: true,
          updatedAt: true,
          author: { select: { name: true, email: true } },
          _count: { select: { elements: true } },
        },
      }),
      ctx.db.task.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        status: row.status,
        isPublic: row.isPublic,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        authorName: row.author.name,
        authorEmail: row.author.email,
        elementCount: row._count.elements,
      })),
      total,
      page: input.page,
      pageSize: input.pageSize,
    };
  }),

  /** Карточка разработки (для детальной страницы). */
  bySlug: publicProcedure.input(taskSlugSchema).query(async ({ ctx, input }) => {
    const viewer = viewerOf(ctx.session);

    try {
      const task = await getTaskForViewer(input.slug, viewer);

      return {
        ...toTaskListItem(task, viewer),
        canEdit: viewer !== null && canEditTask(viewer, task),
        ideaId: task.ideaId,
        idea:
          task.idea === null
            ? null
            : {
                slug: task.idea.slug,
                title: task.idea.title,
                isPublic: task.idea.isPublic,
                ideaTypeName: task.idea.ideaType?.name ?? null,
              },
        agentSetupId: task.agentSetupId,
        agentSetup: task.agentSetup,
        elements: task.elements.map((element) => ({
          id: element.id,
          kind: element.kind,
          text:
            element.revisions[0] === undefined ? null : payloadText(element.revisions[0].payload),
        })),
      };
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  create: protectedProcedure.input(taskCreateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createTask(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  update: protectedProcedure.input(taskUpdateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await updateTask(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  remove: protectedProcedure.input(taskDeleteSchema).mutation(async ({ ctx, input }) => {
    try {
      return await softDeleteTask(input.slug, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  restore: adminProcedure.input(taskDeleteSchema).mutation(async ({ ctx, input }) => {
    try {
      return await restoreTask(input.slug, { id: ctx.user.id, role: 'ADMIN' });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
