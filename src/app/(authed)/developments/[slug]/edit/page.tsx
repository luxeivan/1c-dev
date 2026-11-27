import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Space } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { TextElementForm } from '@/components/element/text-element-form';
import { ApplicationAreaPicker } from '@/components/task/application-area-picker';
import { CustomFieldEditor } from '@/components/task/custom-field-editor';
import { LinkManager } from '@/components/task/link-manager';
import { TaskForm } from '@/components/task/task-form';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Редактирование разработки',
};

type PageProps = { params: { slug: string } };

export default async function EditTaskPage({ params }: PageProps) {
  const caller = await createServerCaller();
  const me = await caller.auth.me();

  if (me === null) {
    redirect(`/login?callbackUrl=/developments/${params.slug}/edit`);
  }

  let task: Awaited<ReturnType<typeof caller.task.bySlug>>;

  try {
    task = await caller.task.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  if (!task.canEdit) {
    redirect(`/developments/${task.slug}`);
  }

  const [categories, tags, ideas, setups, elements, links, areas, fields, fieldValues] =
    await Promise.all([
      caller.category.list(),
      caller.tag.list(),
      caller.idea.options(),
      caller.agentSetup.options(),
      caller.element.list({ taskSlug: task.slug }),
      caller.link.list({ taskSlug: task.slug }),
      caller.applicationArea.list(),
      caller.customField.fields({ entityType: 'TASK' }),
      caller.customField.values({ entityType: 'TASK', entitySlug: task.slug }),
    ]);

  const idea = elements.find((element) => element.kind === 'IDEA');
  const extra = elements.find((element) => element.kind === 'EXTRA_DESC');
  const appAreas = elements
    .filter((element) => element.kind === 'APP_AREA')
    .map((element) => ({
      elementId: element.id,
      applicationAreaId: String(
        (element.latest?.payload as { applicationAreaId?: string } | null)?.applicationAreaId ?? '',
      ),
    }))
    .filter((item) => item.applicationAreaId !== '');

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Link href={`/developments/${task.slug}`}>
            <Button type="link" icon={<ArrowLeftOutlined />} style={{ paddingInline: 0 }}>
              К разработке
            </Button>
          </Link>
          <h1 className="page-section__title">Редактирование</h1>
          <p className="page-section__hint">/{task.slug}</p>
        </div>
      </div>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Публичная разработка видна гостям, если статус не «Черновик»."
      />

      <Space direction="vertical" size={16} style={{ width: '100%', marginBottom: 16 }}>
        <Card
          title="Идея (ТЗ)"
          extra={
            <Link href={`/developments/${task.slug}/prompts`}>
              <Button type="link" style={{ paddingInline: 0 }}>
                Промты и ревизии
              </Button>
            </Link>
          }
        >
          <TextElementForm
            taskSlug={task.slug}
            kind="IDEA"
            initialText={idea?.latest?.text ?? ''}
          />
        </Card>

        <Card title="Дополнительное описание">
          <TextElementForm
            taskSlug={task.slug}
            kind="EXTRA_DESC"
            initialText={extra?.latest?.text ?? ''}
          />
        </Card>
      </Space>

      <Space direction="vertical" size={16} style={{ width: '100%', marginBottom: 16 }}>
        <LinkManager
          taskSlug={task.slug}
          links={links.map((link) => ({
            id: link.id,
            url: link.url,
            label: link.label,
            type: link.type,
          }))}
          canEdit={task.canEdit}
        />
        <ApplicationAreaPicker
          taskSlug={task.slug}
          options={areas.map((area) => ({
            id: area.id,
            name: area.name,
            isApproved: area.isApproved,
          }))}
          attached={appAreas}
          canEdit={task.canEdit}
        />
        <CustomFieldEditor
          entityType="TASK"
          entitySlug={task.slug}
          fields={fields.map((field) => ({
            id: field.id,
            name: field.name,
            type: field.type,
            options: field.options,
            isRequired: field.isRequired,
          }))}
          values={fieldValues}
          canEdit={task.canEdit}
        />
      </Space>

      <TaskForm
        mode="edit"
        initial={{
          slug: task.slug,
          title: task.title,
          status: task.status,
          isPublic: task.isPublic,
          categoryId: task.categoryId,
          ideaId: task.ideaId,
          agentSetupId: task.agentSetupId,
          tagIds: task.tags.map((tag) => tag.id),
        }}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))}
        ideas={ideas.map((idea) => ({ id: idea.id, title: idea.title }))}
        setups={setups.map((setup) => ({ id: setup.id, title: setup.title }))}
      />
    </section>
  );
}
