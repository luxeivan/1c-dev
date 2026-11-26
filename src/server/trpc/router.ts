import { applicationAreaRouter } from '@/server/trpc/routers/applicationArea.router';
import { attachmentRouter } from '@/server/trpc/routers/attachment.router';
import { authRouter } from '@/server/trpc/routers/auth.router';
import { categoryRouter } from '@/server/trpc/routers/category.router';
import { elementRouter } from '@/server/trpc/routers/element.router';
import { tagRouter } from '@/server/trpc/routers/tag.router';
import { taskRouter } from '@/server/trpc/routers/task.router';
import { router } from '@/server/trpc/trpc';

export const appRouter = router({
  auth: authRouter,
  task: taskRouter,
  element: elementRouter,
  attachment: attachmentRouter,
  tag: tagRouter,
  category: categoryRouter,
  applicationArea: applicationAreaRouter,
});

export type AppRouter = typeof appRouter;
