import {
  agentSetupDeleteSchema,
  agentSetupInputSchema,
  agentSetupListSchema,
  agentSetupSlugSchema,
  agentSetupUpdateSchema,
} from '@/lib/validators/agent-setup';
import {
  createAgentSetup,
  deleteAgentSetup,
  getAgentSetupBySlug,
  listAgentSetupAuthors,
  listAgentSetupOptions,
  listAgentSetups,
  updateAgentSetup,
} from '@/server/services/agentSetup.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

export const agentSetupRouter = router({
  /** Список «Настроек компьютера» с фильтрами (гость видит только публичные). */
  list: publicProcedure.input(agentSetupListSchema).query(async ({ ctx, input }) => {
    try {
      return await listAgentSetups(viewerOf(ctx.session), input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Варианты для выбора в карточке разработки. */
  options: protectedProcedure.query(async () => {
    try {
      return await listAgentSetupOptions();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  authors: publicProcedure.query(async ({ ctx }) => {
    try {
      return await listAgentSetupAuthors(viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  bySlug: publicProcedure.input(agentSetupSlugSchema).query(async ({ ctx, input }) => {
    try {
      return await getAgentSetupBySlug(input.slug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  create: protectedProcedure.input(agentSetupInputSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createAgentSetup(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  update: protectedProcedure.input(agentSetupUpdateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await updateAgentSetup(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  remove: protectedProcedure.input(agentSetupDeleteSchema).mutation(async ({ ctx, input }) => {
    try {
      return await deleteAgentSetup(input.slug, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
