import type { Metadata } from 'next';

import { TaskList } from '@/components/task/task-list';
import { parseTaskListParams } from '@/lib/validators/task';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Разработки',
};

type PageProps = {
  searchParams: Record<string, string | string[] | undefined>;
};

export default async function TasksPage({ searchParams }: PageProps) {
  const filters = parseTaskListParams(searchParams);
  const caller = await createServerCaller();

  const [list, categories, tags, authors, areas, me] = await Promise.all([
    caller.task.list(filters),
    caller.category.list(),
    caller.tag.list(),
    caller.task.authors(),
    caller.applicationArea.list(),
    caller.auth.me(),
  ]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <h1 className="page-section__title">Разработки</h1>
          <p className="page-section__hint">
            {me === null
              ? 'Публичные разработки каталога. Войдите, чтобы увидеть приватные.'
              : 'Все доступные вам разработки каталога.'}
          </p>
        </div>
      </div>

      <TaskList
        data={list}
        filters={filters}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))}
        authors={authors.map((author) => ({ id: author.id, name: author.name }))}
        areas={areas.map((area) => ({ id: area.id, name: area.name }))}
        canCreate={me !== null}
      />
    </section>
  );
}
