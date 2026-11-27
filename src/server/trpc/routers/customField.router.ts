import { z } from 'zod';

import { customFieldInputSchema, removeByIdSchema } from '@/lib/validators/admin';
import { entityRefSchema, entityKindSchema } from '@/lib/validators/entity';
import {
  deleteCustomField,
  getEntityCustomValues,
  listAllCustomFields,
  listCustomFields,
  saveCustomField,
  setEntityCustomValues,
} from '@/server/services/customField.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

const fieldsQuerySchema = z.object({
  entityType: entityKindSchema.default('TASK'),
});

const valuesSchema = entityRefSchema.extend({
  values: z
    .array(
      z.object({
        customFieldId: z.string().min(1),
        value: z.unknown(),
      }),
    )
    .max(50),
});

export const customFieldRouter = router({
  /** Справочник кастомных полей для области применения (разработки / идеи / настройки). */
  fields: publicProcedure.input(fieldsQuerySchema.optional()).query(async ({ input }) => {
    try {
      return await listCustomFields(input?.entityType ?? 'TASK');
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Все поля для админки. */
  adminList: adminProcedure.query(async () => {
    try {
      return await listAllCustomFields();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  values: publicProcedure.input(entityRefSchema).query(async ({ ctx, input }) => {
    try {
      return await getEntityCustomValues(input.entityType, input.entitySlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  setValues: protectedProcedure.input(valuesSchema).mutation(async ({ ctx, input }) => {
    try {
      return await setEntityCustomValues(
        input.entityType,
        input.entitySlug,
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
