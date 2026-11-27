import type { Metadata } from 'next';

import { IdeaForm } from '@/components/idea/idea-form';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Новая идея',
};

export default async function NewIdeaPage() {
  const caller = await createServerCaller();
  const types = await caller.idea.types();

  return (
    <section className="page-section">
      <IdeaForm types={types.map((type) => ({ id: type.id, name: type.name }))} />
    </section>
  );
}
