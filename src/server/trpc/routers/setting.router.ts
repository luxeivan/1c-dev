import { settingsSchema } from '@/lib/validators/admin';
import { readSettings, saveUploadSettings } from '@/server/services/setting.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, router } from '@/server/trpc/trpc';

export const settingRouter = router({
  get: adminProcedure.query(async () => {
    try {
      return await readSettings();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  save: adminProcedure.input(settingsSchema).mutation(async ({ ctx, input }) => {
    try {
      return await saveUploadSettings(input, { id: ctx.user.id });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
