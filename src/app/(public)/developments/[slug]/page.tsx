import { EditOutlined } from '@ant-design/icons';
import { Button, Card, Descriptions, Empty, Space, Tag } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { MarkdownView } from '@/components/element/markdown-view';
import { ReactionBar } from '@/components/entity/reaction-bar';
import { CommentList } from '@/components/task/comment-list';
import { CustomFieldEditor } from '@/components/task/custom-field-editor';
import { LinkManager } from '@/components/task/link-manager';
import { PublicityTag, TaskStatusTag } from '@/components/task/task-tags';
import { ELEMENT_KIND_LABELS } from '@/lib/constants';
import { formatBytes } from '@/lib/utils/files';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Разработка',
};

type PageProps = { params: { slug: string } };

const TEXT_KINDS = ['IDEA', 'EXTRA_DESC', 'PROMPT'] as const;

export default async function TaskPage({ params }: PageProps) {
  const caller = await createServerCaller();

  let task: Awaited<ReturnType<typeof caller.task.bySlug>>;

  try {
    task = await caller.task.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  const elements = await caller.element.list({ taskSlug: task.slug });
  const texts = elements.filter(
    (element) =>
      element.latest?.text !== null &&
      element.latest?.text !== undefined &&
      TEXT_KINDS.includes(element.kind as (typeof TEXT_KINDS)[number]),
  );
  const results = elements.filter((element) => element.kind === 'RESULT');

  const [links, areas, fields, fieldValues, comments, reactions, me] = await Promise.all([
    caller.link.list({ taskSlug: task.slug }),
    caller.applicationArea.list(),
    caller.customField.fields({ entityType: 'TASK' }),
    caller.customField.values({ entityType: 'TASK', entitySlug: task.slug }),
    caller.comment.list({ entityType: 'TASK', entitySlug: task.slug }),
    caller.reaction.summary({ entityType: 'TASK', entitySlug: task.slug }),
    caller.auth.me(),
  ]);

  const areaNameById = new Map(areas.map((area) => [area.id, area.name]));
  const taskAreas = elements
    .filter((element) => element.kind === 'APP_AREA')
    .map((element) =>
      String(
        (element.latest?.payload as { applicationAreaId?: string } | null)?.applicationAreaId ?? '',
      ),
    )
    .filter((id) => id !== '')
    .map((id) => areaNameById.get(id) ?? id);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Space size={8} wrap>
            <TaskStatusTag status={task.status} />
            <PublicityTag isPublic={task.isPublic} />
            {task.categoryName !== null ? <Tag>{task.categoryName}</Tag> : null}
          </Space>
          <h1 className="page-section__title page-section__title--task">{task.title}</h1>
          <span className="text-secondary">/{task.slug}</span>
        </div>
        {task.canEdit ? (
          <Space size={8} wrap>
            <Link href={`/developments/${task.slug}/prompts`}>
              <Button>Промты</Button>
            </Link>
            <Link href={`/developments/${task.slug}/results`}>
              <Button>Результаты</Button>
            </Link>
            <Link href={`/developments/${task.slug}/edit`}>
              <Button icon={<EditOutlined />}>Изменить</Button>
            </Link>
          </Space>
        ) : null}
      </div>

      <div style={{ marginBottom: 16 }}>
        <ReactionBar
          entityType="TASK"
          entitySlug={task.slug}
          initial={reactions}
          isAuthed={me !== null}
        />
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Descriptions
          column={{ xs: 1, md: 2 }}
          items={[
            { key: 'author', label: 'Автор', children: task.authorName },
            {
              key: 'updated',
              label: 'Обновлено',
              children: new Date(task.updatedAt).toLocaleString('ru-RU'),
            },
            {
              key: 'created',
              label: 'Создано',
              children: new Date(task.createdAt).toLocaleString('ru-RU'),
            },
            {
              key: 'tags',
              label: 'Теги',
              children:
                task.tags.length === 0 ? (
                  <span className="text-secondary">—</span>
                ) : (
                  <Space size={4} wrap>
                    {task.tags.map((tag) => (
                      <Tag key={tag.id}>{tag.name}</Tag>
                    ))}
                  </Space>
                ),
            },
          ]}
        />
      </Card>

      {task.idea === null ? null : (
        <Card title="Идея" style={{ marginBottom: 16 }}>
          <Space direction="vertical" size={4}>
            <Link href={`/ideas/${task.idea.slug}`}>
              <strong>{task.idea.title}</strong>
            </Link>
            {task.idea.ideaTypeName === null ? null : (
              <span className="text-secondary">{task.idea.ideaTypeName}</span>
            )}
          </Space>
        </Card>
      )}

      {task.agentSetup === null ? null : (
        <Card title="Настройки компьютера" style={{ marginBottom: 16 }}>
          <Link href={`/agent-setups/${task.agentSetup.slug}`}>
            <strong>{task.agentSetup.title}</strong>
          </Link>
        </Card>
      )}

      {texts.length === 0 ? (
        <Card>
          <Empty description="Идея, промты и результаты пока не заполнены" />
        </Card>
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {texts.map((element) => (
            <Card
              key={element.id}
              title={ELEMENT_KIND_LABELS[element.kind]}
              extra={<span className="text-secondary">ревизий: {element.revisionCount}</span>}
            >
              <MarkdownView text={element.latest?.text ?? ''} />
            </Card>
          ))}
        </Space>
      )}

      {results.length > 0 ? (
        <Card title="Результаты" style={{ marginTop: 16 }}>
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            {results.map((result) => (
              <div key={result.id}>
                <Space size={8} wrap>
                  <span className="text-secondary">ревизий: {result.revisionCount}</span>
                  {result.attachments.length === 0 ? (
                    <span className="text-secondary">файлы не приложены</span>
                  ) : null}
                </Space>
                <ul>
                  {result.attachments.map((attachment) => (
                    <li key={attachment.id}>
                      <a href={`/api/files/${attachment.id}`}>{attachment.originalName}</a>{' '}
                      <span className="text-secondary">{formatBytes(attachment.size)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Space>
        </Card>
      ) : null}

      {taskAreas.length > 0 ? (
        <Card title="Области применения" style={{ marginTop: 16 }}>
          <Space size={4} wrap>
            {taskAreas.map((name) => (
              <Tag key={name}>{name}</Tag>
            ))}
          </Space>
        </Card>
      ) : null}

      <div style={{ marginTop: 16 }}>
        <LinkManager
          taskSlug={task.slug}
          links={links.map((link) => ({
            id: link.id,
            url: link.url,
            label: link.label,
            type: link.type,
          }))}
          canEdit={false}
        />
      </div>

      <div style={{ marginTop: 16 }}>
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
          canEdit={false}
        />
      </div>

      <div style={{ marginTop: 16 }}>
        <CommentList
          entityType="TASK"
          entitySlug={task.slug}
          comments={comments.map((comment) => ({
            id: comment.id,
            body: comment.body,
            authorName: comment.authorName,
            createdAt: comment.createdAt.toISOString(),
            canEdit: comment.canEdit,
            likesCount: comment.likesCount,
            likedByMe: comment.likedByMe,
          }))}
          canComment={me !== null}
        />
      </div>

      <div style={{ marginTop: 16 }}>
        <Link href={`/developments/${task.slug}/versions`}>
          <Button>{task.canEdit ? 'Версии' : 'История версий'}</Button>
        </Link>
      </div>
    </section>
  );
}
