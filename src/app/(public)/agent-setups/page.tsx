import type { Metadata } from 'next';

import { SetupList } from '@/components/agent-setup/setup-list';
import { parseAgentSetupListParams } from '@/lib/validators/agent-setup';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Настройки компьютера',
};

type PageProps = {
  searchParams: Record<string, string | string[] | undefined>;
};

export default async function AgentSetupsPage({ searchParams }: PageProps) {
  const filters = parseAgentSetupListParams(searchParams);
  const caller = await createServerCaller();

  const [list, authors, me] = await Promise.all([
    caller.agentSetup.list(filters),
    caller.agentSetup.authors(),
    caller.auth.me(),
  ]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <h1 className="page-section__title">Настройки компьютера с агентом</h1>
          <p className="page-section__hint">
            {me === null
              ? 'Публичные настройки каталога. Войдите, чтобы увидеть приватные.'
              : 'Все доступные вам настройки компьютера.'}
          </p>
        </div>
      </div>

      <SetupList
        data={list}
        filters={filters}
        authors={authors.map((author) => ({ id: author.id, name: author.name }))}
        canCreate={me !== null}
      />
    </section>
  );
}
