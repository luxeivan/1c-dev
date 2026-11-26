import type { Session } from 'next-auth';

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
import type { ActionUser } from '@/server/services/task.service';
import {
  createTask,
  getTaskForViewer,
  payloadText,
  restoreTask,
  softDeleteTask,
  updateTask,
} from '@/server/services/task.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';

function viewerOf(session: Session | null): ActionUser | null {
  const user = session?.user;

  if (user === undefined || user.id === '') {
    return null;
  }

  return { id: user.id, role: user.role };
}

export const taskRouter = router({
  /** Список задач с серверной пагинацией, сортировкой и фильтрами (§5.1, §6). */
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

  /** Карточка задачи (для детальной страницы). */
  bySlug: publicProcedure.input(taskSlugSchema).query(async ({ ctx, input }) => {
    const viewer = viewerOf(ctx.session);

    try {
      const task = await getTaskForViewer(input.slug, viewer);

      return {
        ...toTaskListItem(task, viewer),
        canEdit: viewer !== null && canEditTask(viewer, task),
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
