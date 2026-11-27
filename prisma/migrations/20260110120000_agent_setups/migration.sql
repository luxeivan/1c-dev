-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "agent_setup_id" TEXT;

-- CreateTable
CREATE TABLE "agent_setups" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "os" TEXT NOT NULL DEFAULT '',
    "ai_model" TEXT NOT NULL DEFAULT '',
    "integrator_url" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "programs" JSONB NOT NULL DEFAULT '[]',
    "skills" JSONB NOT NULL DEFAULT '[]',
    "config_files" JSONB NOT NULL DEFAULT '[]',
    "pdf_attachment_id" TEXT,
    "author_id" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "agent_setups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agent_setups_slug_key" ON "agent_setups"("slug");

-- CreateIndex
CREATE INDEX "agent_setups_author_id_idx" ON "agent_setups"("author_id");

-- CreateIndex
CREATE INDEX "agent_setups_is_public_deleted_at_idx" ON "agent_setups"("is_public", "deleted_at");

-- CreateIndex
CREATE INDEX "tasks_agent_setup_id_idx" ON "tasks"("agent_setup_id");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_agent_setup_id_fkey" FOREIGN KEY ("agent_setup_id") REFERENCES "agent_setups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_setups" ADD CONSTRAINT "agent_setups_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_setups" ADD CONSTRAINT "agent_setups_pdf_attachment_id_fkey" FOREIGN KEY ("pdf_attachment_id") REFERENCES "attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

