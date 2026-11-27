-- CreateEnum
CREATE TYPE "EntityKind" AS ENUM ('TASK', 'IDEA', 'AGENT_SETUP');

-- DropForeignKey
ALTER TABLE "attachments" DROP CONSTRAINT "attachments_task_id_fkey";

-- DropForeignKey
ALTER TABLE "comments" DROP CONSTRAINT "comments_task_id_fkey";

-- DropForeignKey
ALTER TABLE "custom_field_values" DROP CONSTRAINT "custom_field_values_task_id_fkey";

-- DropIndex
DROP INDEX "attachments_task_id_checksum_idx";

-- DropIndex
DROP INDEX "attachments_task_id_idx";

-- DropIndex
DROP INDEX "comments_task_id_created_at_idx";

-- DropIndex
DROP INDEX "custom_field_values_custom_field_id_task_id_key";

-- DropIndex
DROP INDEX "custom_field_values_task_id_idx";

-- AlterTable: переименование без потери данных (task_id → entity_id)
ALTER TABLE "attachments" RENAME COLUMN "task_id" TO "entity_id";

-- AlterTable
ALTER TABLE "attachments" ADD COLUMN "entity_type" "EntityKind" NOT NULL DEFAULT 'TASK';

-- AlterTable: переименование без потери данных (task_id → entity_id)
ALTER TABLE "comments" RENAME COLUMN "task_id" TO "entity_id";

-- AlterTable
ALTER TABLE "comments" ADD COLUMN "entity_type" "EntityKind" NOT NULL DEFAULT 'TASK';

-- AlterTable: переименование без потери данных (task_id → entity_id)
ALTER TABLE "custom_field_values" RENAME COLUMN "task_id" TO "entity_id";

-- AlterTable
ALTER TABLE "custom_field_values" ADD COLUMN "entity_type" "EntityKind" NOT NULL DEFAULT 'TASK';

-- AlterTable
ALTER TABLE "custom_fields" ADD COLUMN     "entity_type" "EntityKind" NOT NULL DEFAULT 'TASK';

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "idea_id" TEXT;

-- CreateTable
CREATE TABLE "idea_types" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idea_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ideas" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "pdf_attachment_id" TEXT,
    "idea_type_id" TEXT,
    "author_id" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "ideas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "likes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "entity_type" "EntityKind" NOT NULL,
    "entity_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "views" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "entity_type" "EntityKind" NOT NULL,
    "entity_id" TEXT NOT NULL,
    "viewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comment_likes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "comment_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_likes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "idea_types_slug_key" ON "idea_types"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "ideas_slug_key" ON "ideas"("slug");

-- CreateIndex
CREATE INDEX "ideas_author_id_idx" ON "ideas"("author_id");

-- CreateIndex
CREATE INDEX "ideas_idea_type_id_idx" ON "ideas"("idea_type_id");

-- CreateIndex
CREATE INDEX "ideas_is_public_deleted_at_idx" ON "ideas"("is_public", "deleted_at");

-- CreateIndex
CREATE INDEX "likes_entity_type_entity_id_idx" ON "likes"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "likes_user_id_entity_type_entity_id_key" ON "likes"("user_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "views_entity_type_entity_id_idx" ON "views"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "views_user_id_entity_type_entity_id_key" ON "views"("user_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "comment_likes_comment_id_idx" ON "comment_likes"("comment_id");

-- CreateIndex
CREATE UNIQUE INDEX "comment_likes_user_id_comment_id_key" ON "comment_likes"("user_id", "comment_id");

-- CreateIndex
CREATE INDEX "attachments_entity_type_entity_id_idx" ON "attachments"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "attachments_entity_type_entity_id_checksum_idx" ON "attachments"("entity_type", "entity_id", "checksum");

-- CreateIndex
CREATE INDEX "comments_entity_type_entity_id_created_at_idx" ON "comments"("entity_type", "entity_id", "created_at");

-- CreateIndex
CREATE INDEX "custom_field_values_entity_type_entity_id_idx" ON "custom_field_values"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_field_values_custom_field_id_entity_type_entity_id_key" ON "custom_field_values"("custom_field_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "custom_fields_entity_type_sort_order_idx" ON "custom_fields"("entity_type", "sort_order");

-- CreateIndex
CREATE INDEX "tasks_idea_id_idx" ON "tasks"("idea_id");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ideas" ADD CONSTRAINT "ideas_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ideas" ADD CONSTRAINT "ideas_idea_type_id_fkey" FOREIGN KEY ("idea_type_id") REFERENCES "idea_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ideas" ADD CONSTRAINT "ideas_pdf_attachment_id_fkey" FOREIGN KEY ("pdf_attachment_id") REFERENCES "attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "likes" ADD CONSTRAINT "likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "views" ADD CONSTRAINT "views_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_likes" ADD CONSTRAINT "comment_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_likes" ADD CONSTRAINT "comment_likes_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

