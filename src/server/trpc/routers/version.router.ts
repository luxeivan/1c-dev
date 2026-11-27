import {
  versionCreateSchema,
  versionDiffSchema,
  versionIdSchema,
  versionListSchema,
  versionPublishSchema,
  versionRollbackSchema,
  versionUpdateSchema,
} from '@/lib/validators/version';
import {
  createVersion,
  diffVersions,
  listVersions,
  publishVersion,
  rollbackToVersion,
  updateVersion,
  versionById,
} from '@/server/services/version.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

export const versionRouter = router({
  /** Ручные релизы разработки (черновики и опубликованные). */
  list: publicProcedure.input(versionListSchema).query(async ({ ctx, input }) => {
    try {
      return await listVersions(input.taskSlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  byId: publicProcedure.input(versionIdSchema).query(async ({ ctx, input }) => {
    try {
      return await versionById(input.versionId, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Создать снимок выбранных ревизий (черновик или сразу опубликованную версию). */
  create: protectedProcedure.input(versionCreateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createVersion(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  update: protectedProcedure.input(versionUpdateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await updateVersion(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  publish: protectedProcedure.input(versionPublishSchema).mutation(async ({ ctx, input }) => {
    try {
      return await publishVersion(input.versionId, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  rollback: protectedProcedure.input(versionRollbackSchema).mutation(async ({ ctx, input }) => {
    try {
      return await rollbackToVersion(input.versionId, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  diff: publicProcedure.input(versionDiffSchema).query(async ({ ctx, input }) => {
    try {
      return await diffVersions(input.fromVersionId, input.toVersionId, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
