import { EditOutlined } from '@ant-design/icons';
import { Button, Card, Space } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { MarkdownView } from '@/components/element/markdown-view';
import { ReactionBar } from '@/components/entity/reaction-bar';
import { CommentList } from '@/components/task/comment-list';
import { CustomFieldEditor } from '@/components/task/custom-field-editor';
import { PublicityTag } from '@/components/task/task-tags';
import { formatBytes } from '@/lib/utils/files';
import type { AgentSetupItem } from '@/lib/validators/agent-setup';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Настройки компьютера',
};

type PageProps = { params: { slug: string } };

function ItemList({ title, items }: { title: string; items: AgentSetupItem[] }) {
  return (
    <Card title={title} style={{ marginBottom: 16 }}>
      {items.length === 0 ? (
        <span className="text-secondary">Не заполнено</span>
      ) : (
        <ul className="setup-items">
          {items.map((item) => (
            <li key={`${item.name}-${item.url}`}>
              {item.url === '' ? (
                item.name
              ) : (
                <a href={item.url} target="_blank" rel="noreferrer noopener">
                  {item.name}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default async function AgentSetupPage({ params }: PageProps) {
  const caller = await createServerCaller();

  let setup: Awaited<ReturnType<typeof caller.agentSetup.bySlug>>;

  try {
    setup = await caller.agentSetup.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  const [fields, fieldValues, comments, reactions, me] = await Promise.all([
    caller.customField.fields({ entityType: 'AGENT_SETUP' }),
    caller.customField.values({ entityType: 'AGENT_SETUP', entitySlug: setup.slug }),
    caller.comment.list({ entityType: 'AGENT_SETUP', entitySlug: setup.slug }),
    caller.reaction.summary({ entityType: 'AGENT_SETUP', entitySlug: setup.slug }),
    caller.auth.me(),
  ]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Space size={8} wrap>
            <PublicityTag isPublic={setup.isPublic} />
          </Space>
          <h1 className="page-section__title page-section__title--task">{setup.title}</h1>
          <span className="text-secondary">
            Автор: {setup.authorName} · обновлено{' '}
            {setup.updatedAt.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
          </span>
        </div>
        {setup.canEdit ? (
          <Link href={`/agent-setups/${setup.slug}/edit`}>
            <Button icon={<EditOutlined />}>Изменить</Button>
          </Link>
        ) : null}
      </div>

      <div style={{ marginBottom: 16 }}>
        <ReactionBar
          entityType="AGENT_SETUP"
          entitySlug={setup.slug}
          initial={reactions}
          isAuthed={me !== null}
        />
      </div>

      <Card title="Параметры" style={{ marginBottom: 16 }}>
        <ul className="setup-items">
          <li>Операционная система: {setup.os === '' ? '—' : setup.os}</li>
          <li>Модель ИИ: {setup.aiModel === '' ? '—' : setup.aiModel}</li>
          <li>
            Адрес интегратора:{' '}
            {setup.integratorUrl === '' ? (
              '—'
            ) : (
              <a href={setup.integratorUrl} target="_blank" rel="noreferrer noopener">
                {setup.integratorUrl}
              </a>
            )}
          </li>
        </ul>
      </Card>

      <Card title="Описание" style={{ marginBottom: 16 }}>
        {setup.description.trim() === '' ? (
          <span className="text-secondary">Описание не заполнено</span>
        ) : (
          <MarkdownView text={setup.description} />
        )}
      </Card>

      {setup.pdfAttachment === null ? null : (
        <Card title="Описание в PDF" style={{ marginBottom: 16 }}>
          <a href={`/api/files/${setup.pdfAttachment.id}`}>
            <Button>Скачать «{setup.pdfAttachment.originalName}»</Button>
          </a>{' '}
          <span className="text-secondary">{formatBytes(setup.pdfAttachment.size)}</span>
        </Card>
      )}

      <ItemList title="Программные продукты" items={setup.programs} />
      <ItemList title="Скилы" items={setup.skills} />
      <ItemList title="Файлы настроек" items={setup.configFiles} />

      <Card title="Разработки с этой настройкой" style={{ marginBottom: 16 }}>
        {setup.tasks.length === 0 ? (
          <span className="text-secondary">Пока не привязано ни одной разработки</span>
        ) : (
          <Space direction="vertical" size={4}>
            {setup.tasks.map((task) => (
              <Link key={task.slug} href={`/developments/${task.slug}`}>
                {task.title}
              </Link>
            ))}
          </Space>
        )}
      </Card>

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

      <div style={{ marginTop: 16 }}>
        <CommentList
          entityType="AGENT_SETUP"
          entitySlug={setup.slug}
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
    </section>
  );
}
