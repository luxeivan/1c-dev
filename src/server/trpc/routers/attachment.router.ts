import { z } from 'zod';

import { listTaskAttachments } from '@/server/services/attachment.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

const taskSlugSchema = z.object({ taskSlug: z.string().trim().min(1) });

export const attachmentRouter = router({
  /** Файлы разработки (загрузка — `POST /api/files/upload`, скачивание — `/api/files/<id>`). */
  list: publicProcedure.input(taskSlugSchema).query(async ({ ctx, input }) => {
    try {
      return await listTaskAttachments(input.taskSlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
