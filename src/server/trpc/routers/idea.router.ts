import { removeByIdSchema } from '@/lib/validators/admin';
import {
  ideaDeleteSchema,
  ideaInputSchema,
  ideaListSchema,
  ideaSlugSchema,
  ideaTypeInputSchema,
  ideaUpdateSchema,
} from '@/lib/validators/idea';
import {
  createIdea,
  deleteIdea,
  deleteIdeaType,
  getIdeaBySlug,
  listIdeaAuthors,
  listIdeaOptions,
  listIdeas,
  listIdeaTypes,
  saveIdeaType,
  updateIdea,
} from '@/server/services/idea.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

export const ideaRouter = router({
  /** Список идей с фильтрами (гость видит только публичные). */
  list: publicProcedure.input(ideaListSchema).query(async ({ ctx, input }) => {
    try {
      return await listIdeas(viewerOf(ctx.session), input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Варианты для выбора идеи в карточке разработки. */
  options: protectedProcedure.query(async () => {
    try {
      return await listIdeaOptions();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  authors: publicProcedure.query(async ({ ctx }) => {
    try {
      return await listIdeaAuthors(viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  bySlug: publicProcedure.input(ideaSlugSchema).query(async ({ ctx, input }) => {
    try {
      return await getIdeaBySlug(input.slug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  create: protectedProcedure.input(ideaInputSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createIdea(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  update: protectedProcedure.input(ideaUpdateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await updateIdea(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  remove: protectedProcedure.input(ideaDeleteSchema).mutation(async ({ ctx, input }) => {
    try {
      return await deleteIdea(input.slug, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Справочник «Вид идеи». */
  types: publicProcedure.query(async () => {
    try {
      return await listIdeaTypes();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  saveType: adminProcedure.input(ideaTypeInputSchema).mutation(async ({ input }) => {
    try {
      return await saveIdeaType(input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  removeType: adminProcedure.input(removeByIdSchema).mutation(async ({ input }) => {
    try {
      return await deleteIdeaType(input.id);
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
