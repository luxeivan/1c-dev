import type { Metadata } from 'next';

import { TaskForm } from '@/components/task/task-form';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Новая разработка',
};

export default async function NewTaskPage() {
  const caller = await createServerCaller();
  const [categories, tags] = await Promise.all([caller.category.list(), caller.tag.list()]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <h1 className="page-section__title">Новая разработка</h1>
          <p className="page-section__hint">
            Название и метаданные — сейчас. Идея, промты и результаты появятся на этапе 4.
          </p>
        </div>
      </div>

      <TaskForm
        mode="create"
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))}
      />
    </section>
  );
}
