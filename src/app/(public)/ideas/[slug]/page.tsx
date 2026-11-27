import { EditOutlined } from '@ant-design/icons';
import { Button, Card, Space, Tag } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { MarkdownView } from '@/components/element/markdown-view';
import { ReactionBar } from '@/components/entity/reaction-bar';
import { CommentList } from '@/components/task/comment-list';
import { CustomFieldEditor } from '@/components/task/custom-field-editor';
import { PublicityTag, TaskStatusTag } from '@/components/task/task-tags';
import { formatBytes } from '@/lib/utils/files';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Идея',
};

type PageProps = { params: { slug: string } };

export default async function IdeaPage({ params }: PageProps) {
  const caller = await createServerCaller();

  let idea: Awaited<ReturnType<typeof caller.idea.bySlug>>;

  try {
    idea = await caller.idea.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  const [fields, fieldValues, comments, reactions, me] = await Promise.all([
    caller.customField.fields({ entityType: 'IDEA' }),
    caller.customField.values({ entityType: 'IDEA', entitySlug: idea.slug }),
    caller.comment.list({ entityType: 'IDEA', entitySlug: idea.slug }),
    caller.reaction.summary({ entityType: 'IDEA', entitySlug: idea.slug }),
    caller.auth.me(),
  ]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Space size={8} wrap>
            <TaskStatusTag status={idea.status} />
            <PublicityTag isPublic={idea.isPublic} />
            {idea.ideaTypeName === null ? null : <Tag>{idea.ideaTypeName}</Tag>}
          </Space>
          <h1 className="page-section__title page-section__title--task">{idea.title}</h1>
          <span className="text-secondary">
            Автор: {idea.authorName} · обновлено{' '}
            {idea.updatedAt.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
          </span>
        </div>
        {idea.canEdit ? (
          <Link href={`/ideas/${idea.slug}/edit`}>
            <Button icon={<EditOutlined />}>Изменить</Button>
          </Link>
        ) : null}
      </div>

      <div style={{ marginBottom: 16 }}>
        <ReactionBar
          entityType="IDEA"
          entitySlug={idea.slug}
          initial={reactions}
          isAuthed={me !== null}
        />
      </div>

      <Card title="Описание" style={{ marginBottom: 16 }}>
        {idea.description.trim() === '' ? (
          <span className="text-secondary">Описание не заполнено</span>
        ) : (
          <MarkdownView text={idea.description} />
        )}
      </Card>

      {idea.pdfAttachment === null ? null : (
        <Card title="Описание в PDF" style={{ marginBottom: 16 }}>
          <a href={`/api/files/${idea.pdfAttachment.id}`}>
            <Button>Скачать «{idea.pdfAttachment.originalName}»</Button>
          </a>{' '}
          <span className="text-secondary">{formatBytes(idea.pdfAttachment.size)}</span>
        </Card>
      )}

      <Card title="Разработки по идее" style={{ marginBottom: 16 }}>
        {idea.tasks.length === 0 ? (
          <span className="text-secondary">Пока не привязано ни одной разработки</span>
        ) : (
          <Space direction="vertical" size={4}>
            {idea.tasks.map((task) => (
              <Link key={task.slug} href={`/developments/${task.slug}`}>
                {task.title}
              </Link>
            ))}
          </Space>
        )}
      </Card>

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

      <div style={{ marginTop: 16 }}>
        <CommentList
          entityType="IDEA"
          entitySlug={idea.slug}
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
