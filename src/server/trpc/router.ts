import { agentSetupRouter } from '@/server/trpc/routers/agentSetup.router';
import { applicationAreaRouter } from '@/server/trpc/routers/applicationArea.router';
import { attachmentRouter } from '@/server/trpc/routers/attachment.router';
import { auditRouter } from '@/server/trpc/routers/audit.router';
import { authRouter } from '@/server/trpc/routers/auth.router';
import { categoryRouter } from '@/server/trpc/routers/category.router';
import { commentRouter } from '@/server/trpc/routers/comment.router';
import { customFieldRouter } from '@/server/trpc/routers/customField.router';
import { elementRouter } from '@/server/trpc/routers/element.router';
import { ideaRouter } from '@/server/trpc/routers/idea.router';
import { linkRouter } from '@/server/trpc/routers/link.router';
import { notificationRouter } from '@/server/trpc/routers/notification.router';
import { reactionRouter } from '@/server/trpc/routers/reaction.router';
import { settingRouter } from '@/server/trpc/routers/setting.router';
import { tagRouter } from '@/server/trpc/routers/tag.router';
import { taskRouter } from '@/server/trpc/routers/task.router';
import { userRouter } from '@/server/trpc/routers/user.router';
import { versionRouter } from '@/server/trpc/routers/version.router';
import { router } from '@/server/trpc/trpc';

export const appRouter = router({
  auth: authRouter,
  task: taskRouter,
  element: elementRouter,
  idea: ideaRouter,
  agentSetup: agentSetupRouter,
  reaction: reactionRouter,
  attachment: attachmentRouter,
  link: linkRouter,
  comment: commentRouter,
  customField: customFieldRouter,
  version: versionRouter,
  user: userRouter,
  audit: auditRouter,
  setting: settingRouter,
  notification: notificationRouter,
  tag: tagRouter,
  category: categoryRouter,
  applicationArea: applicationAreaRouter,
});

export type AppRouter = typeof appRouter;
