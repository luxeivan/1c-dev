import { z } from 'zod';

import { applicationAreaReviewSchema, removeByIdSchema } from '@/lib/validators/admin';
import {
  createApplicationArea,
  deleteApplicationArea,
  listApplicationAreas,
  listAreasForAdmin,
  reviewApplicationArea,
  saveApplicationArea,
} from '@/server/services/applicationArea.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

const areaCreateSchema = z.object({ name: z.string().trim().min(2).max(120) });

const areaSaveSchema = z.object({
  id: z.string().min(1).max(40).optional(),
  name: z.string().trim().min(2, 'Название не короче 2 символов').max(120),
  isApproved: z.boolean().optional(),
});

export const applicationAreaRouter = router({
  /** Подтверждённые области всем, свои pending — автору (§4.2). */
  list: publicProcedure.query(async ({ ctx }) => {
    try {
      return await listApplicationAreas(viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Пользователь может предложить свою область — она уйдёт на модерацию. */
  create: protectedProcedure.input(areaCreateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createApplicationArea(input.name, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Все области, включая pending (админка). */
  adminList: adminProcedure.query(async () => {
    try {
      return await listAreasForAdmin();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Создание/переименование области (админка). */
  save: adminProcedure.input(areaSaveSchema).mutation(async ({ ctx, input }) => {
    try {
      return await saveApplicationArea(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Удаление области (админка); запрещено, если область используется. */
  remove: adminProcedure.input(removeByIdSchema).mutation(async ({ ctx, input }) => {
    try {
      return await deleteApplicationArea(input.id, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  review: adminProcedure.input(applicationAreaReviewSchema).mutation(async ({ ctx, input }) => {
    try {
      return await reviewApplicationArea(input.id, input.isApproved, {
        id: ctx.user.id,
        role: ctx.user.role,
      });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
