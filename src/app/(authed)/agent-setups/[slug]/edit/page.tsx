import { Card } from 'antd';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { SetupForm } from '@/components/agent-setup/setup-form';
import { EntityPdf } from '@/components/entity/entity-pdf';
import { CustomFieldEditor } from '@/components/task/custom-field-editor';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Редактирование настройки компьютера',
};

type PageProps = { params: { slug: string } };

export default async function EditAgentSetupPage({ params }: PageProps) {
  const caller = await createServerCaller();

  let setup: Awaited<ReturnType<typeof caller.agentSetup.bySlug>>;

  try {
    setup = await caller.agentSetup.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  if (!setup.canEdit) {
    redirect(`/agent-setups/${setup.slug}`);
  }

  const [fields, fieldValues] = await Promise.all([
    caller.customField.fields({ entityType: 'AGENT_SETUP' }),
    caller.customField.values({ entityType: 'AGENT_SETUP', entitySlug: setup.slug }),
  ]);

  return (
    <section className="page-section">
      <SetupForm
        initial={{
          slug: setup.slug,
          title: setup.title,
          os: setup.os,
          aiModel: setup.aiModel,
          integratorUrl: setup.integratorUrl,
          description: setup.description,
          programs: setup.programs,
          skills: setup.skills,
          configFiles: setup.configFiles,
          isPublic: setup.isPublic,
        }}
      />

      <Card title="Описание в PDF" style={{ marginTop: 16 }}>
        <EntityPdf
          kind="AGENT_SETUP"
          entitySlug={setup.slug}
          pdf={setup.pdfAttachment}
          canEdit={setup.canEdit}
        />
      </Card>

      <div style={{ marginTop: 16 }}>
        <CustomFieldEditor
          entityType="AGENT_SETUP"
          entitySlug={setup.slug}
          fields={fields.map((field) => ({
            id: field.id,
            name: field.name,
            type: field.type,
            options: field.options,
            isRequired: field.isRequired,
          }))}
          values={fieldValues}
          canEdit={setup.canEdit}
        />
      </div>
    </section>
  );
}
