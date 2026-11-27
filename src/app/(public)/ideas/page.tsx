import type { Metadata } from 'next';

import { IdeaList } from '@/components/idea/idea-list';
import { parseIdeaListParams } from '@/lib/validators/idea';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Идеи',
};

type PageProps = {
  searchParams: Record<string, string | string[] | undefined>;
};

export default async function IdeasPage({ searchParams }: PageProps) {
  const filters = parseIdeaListParams(searchParams);
  const caller = await createServerCaller();

  const [list, types, authors, me] = await Promise.all([
    caller.idea.list(filters),
    caller.idea.types(),
    caller.idea.authors(),
    caller.auth.me(),
  ]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <h1 className="page-section__title">Идеи</h1>
          <p className="page-section__hint">
            {me === null
              ? 'Публичные идеи каталога. Войдите, чтобы увидеть приватные.'
              : 'Все доступные вам идеи каталога.'}
          </p>
        </div>
      </div>

      <IdeaList
        data={list}
        filters={filters}
        types={types.map((type) => ({ id: type.id, name: type.name }))}
        authors={authors.map((author) => ({ id: author.id, name: author.name }))}
        canCreate={me !== null}
      />
    </section>
  );
}
