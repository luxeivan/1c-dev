import { applicationAreaRouter } from '@/server/trpc/routers/applicationArea.router';
import { authRouter } from '@/server/trpc/routers/auth.router';
import { categoryRouter } from '@/server/trpc/routers/category.router';
import { tagRouter } from '@/server/trpc/routers/tag.router';
import { taskRouter } from '@/server/trpc/routers/task.router';
import { router } from '@/server/trpc/trpc';

export const appRouter = router({
  auth: authRouter,
  task: taskRouter,
  tag: tagRouter,
  category: categoryRouter,
  applicationArea: applicationAreaRouter,
});

export type AppRouter = typeof appRouter;
