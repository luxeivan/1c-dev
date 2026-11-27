import { Card } from 'antd';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { EntityPdf } from '@/components/entity/entity-pdf';
import { IdeaForm } from '@/components/idea/idea-form';
import { CustomFieldEditor } from '@/components/task/custom-field-editor';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Редактирование идеи',
};

type PageProps = { params: { slug: string } };

export default async function EditIdeaPage({ params }: PageProps) {
  const caller = await createServerCaller();

  let idea: Awaited<ReturnType<typeof caller.idea.bySlug>>;

  try {
    idea = await caller.idea.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  if (!idea.canEdit) {
    redirect(`/ideas/${idea.slug}`);
  }

  const [types, fields, fieldValues] = await Promise.all([
    caller.idea.types(),
    caller.customField.fields({ entityType: 'IDEA' }),
    caller.customField.values({ entityType: 'IDEA', entitySlug: idea.slug }),
  ]);

  return (
    <section className="page-section">
      <IdeaForm
        types={types.map((type) => ({ id: type.id, name: type.name }))}
        initial={{
          slug: idea.slug,
          title: idea.title,
          status: idea.status,
          description: idea.description,
          ideaTypeId: idea.ideaTypeId,
          isPublic: idea.isPublic,
        }}
      />

      <Card title="Описание в PDF" style={{ marginTop: 16 }}>
        <EntityPdf
          kind="IDEA"
          entitySlug={idea.slug}
          pdf={idea.pdfAttachment}
          canEdit={idea.canEdit}
        />
      </Card>

      <div style={{ marginTop: 16 }}>
        <CustomFieldEditor
          entityType="IDEA"
          entitySlug={idea.slug}
          fields={fields.map((field) => ({
            id: field.id,
            name: field.name,
            type: field.type,
            options: field.options,
            isRequired: field.isRequired,
          }))}
          values={fieldValues}
          canEdit={idea.canEdit}
        />
      </div>
    </section>
  );
}
