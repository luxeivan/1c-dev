-- Этап 2: имена индексов/констрейнтов после переименования колонок в snake_case.

ALTER TABLE "tasks" RENAME CONSTRAINT "tasks_currentVersionId_fkey" TO "tasks_current_version_id_fkey";
ALTER INDEX "application_areas_isApproved_idx" RENAME TO "application_areas_is_approved_idx";
ALTER INDEX "audit_logs_createdAt_idx" RENAME TO "audit_logs_created_at_idx";
ALTER INDEX "comments_taskId_createdAt_idx" RENAME TO "comments_taskId_created_at_idx";
ALTER INDEX "element_revisions_elementId_createdAt_idx" RENAME TO "element_revisions_elementId_created_at_idx";
ALTER INDEX "notifications_createdAt_idx" RENAME TO "notifications_created_at_idx";
ALTER INDEX "notifications_userId_isRead_idx" RENAME TO "notifications_userId_is_read_idx";
ALTER INDEX "sessions_sessionToken_key" RENAME TO "sessions_session_token_key";
ALTER INDEX "task_versions_taskId_createdAt_idx" RENAME TO "task_versions_taskId_created_at_idx";
ALTER INDEX "tasks_currentVersionId_key" RENAME TO "tasks_current_version_id_key";
ALTER INDEX "tasks_isPublic_deletedAt_status_idx" RENAME TO "tasks_is_public_deletedAt_status_idx";
ALTER INDEX "tasks_isPublic_idx" RENAME TO "tasks_is_public_idx";
