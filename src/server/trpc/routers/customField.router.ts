import { z } from 'zod';

import { customFieldInputSchema, removeByIdSchema } from '@/lib/validators/admin';
import { customFieldValuesSchema } from '@/lib/validators/task-extras';
import {
  deleteCustomField,
  getTaskCustomValues,
  listCustomFields,
  saveCustomField,
  setTaskCustomValues,
} from '@/server/services/customField.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

const taskSlugSchema = z.object({ taskSlug: z.string().trim().min(1) });

export const customFieldRouter = router({
  /** Справочник кастомных полей (создание/редактирование — админка, этап 8). */
  fields: publicProcedure.query(async () => {
    try {
      return await listCustomFields();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  values: publicProcedure.input(taskSlugSchema).query(async ({ ctx, input }) => {
    try {
      return await getTaskCustomValues(input.taskSlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  setValues: protectedProcedure.input(customFieldValuesSchema).mutation(async ({ ctx, input }) => {
    try {
      return await setTaskCustomValues(
        input.taskSlug,
        input.values.map((item) => ({ customFieldId: item.customFieldId, value: item.value })),
        { id: ctx.user.id, role: ctx.user.role },
      );
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Создание/правка поля (админка). */
  save: adminProcedure.input(customFieldInputSchema).mutation(async ({ input }) => {
    try {
      return await saveCustomField(input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  remove: adminProcedure.input(removeByIdSchema).mutation(async ({ input }) => {
    try {
      return await deleteCustomField(input.id);
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
