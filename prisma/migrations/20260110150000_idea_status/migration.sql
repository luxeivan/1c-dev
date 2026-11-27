-- Статусы идей (как у разработок): черновик / в работе / готово / архив.
ALTER TABLE "ideas" ADD COLUMN "status" "task_status" NOT NULL DEFAULT 'DRAFT';

-- Существующие идеи не должны «пропасть» у гостей: публичные помечаем как готовые.
UPDATE "ideas" SET "status" = 'DONE' WHERE "is_public" = true;
