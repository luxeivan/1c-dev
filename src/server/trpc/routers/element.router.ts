import { z } from 'zod';

import { diffLines } from '@/lib/utils/diff';
import {
  elementDiffSchema,
  elementHistorySchema,
  elementListSchema,
  elementSaveSchema,
} from '@/lib/validators/element';
import {
  deleteElement,
  elementHistory,
  listTaskElements,
  loadRevisionsForDiff,
  saveElementRevision,
} from '@/server/services/element.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

export const elementRouter = router({
  /** Элементы разработки с последней ревизией (§4.2, §5.3). */
  list: publicProcedure.input(elementListSchema).query(async ({ ctx, input }) => {
    try {
      return await listTaskElements(input.taskSlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Сохранение = новая ревизия (или отсутствие новой, если payload не изменился). */
  save: protectedProcedure.input(elementSaveSchema).mutation(async ({ ctx, input }) => {
    try {
      return await saveElementRevision(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Soft-delete элемента (кроме IDEA/EXTRA_DESC). */
  remove: protectedProcedure
    .input(z.object({ elementId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await deleteElement(input.elementId, { id: ctx.user.id, role: ctx.user.role });
      } catch (error) {
        throwTrpcError(error);
      }
    }),

  /** История ревизий элемента. */
  history: publicProcedure.input(elementHistorySchema).query(async ({ ctx, input }) => {
    try {
      return await elementHistory(input.elementId, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Построчный unified diff между двумя ревизиями (§4.3 п.6). */
  diff: publicProcedure.input(elementDiffSchema).query(async ({ ctx, input }) => {
    try {
      const { from, to } = await loadRevisionsForDiff(
        input.elementId,
        input.from,
        input.to,
        viewerOf(ctx.session),
      );

      const before = from.text ?? '';
      const after = to.text ?? '';
      const result = diffLines(before, after);

      return {
        from: {
          revisionNumber: from.revisionNumber,
          authorName: from.authorName,
          createdAt: from.createdAt,
        },
        to: {
          revisionNumber: to.revisionNumber,
          authorName: to.authorName,
          createdAt: to.createdAt,
        },
        lines: result.lines,
        summary: result.summary,
      };
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
