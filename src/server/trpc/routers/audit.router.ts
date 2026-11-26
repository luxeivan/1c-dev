import { auditListSchema } from '@/lib/validators/admin';
import { listAuditEntityTypes, listAuditLogs } from '@/server/services/audit.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, router } from '@/server/trpc/trpc';

export const auditRouter = router({
  list: adminProcedure.input(auditListSchema).query(async ({ input }) => {
    try {
      return await listAuditLogs(input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  entityTypes: adminProcedure.query(async () => {
    try {
      return await listAuditEntityTypes();
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
