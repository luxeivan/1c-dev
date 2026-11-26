import { EditOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Descriptions, Empty, Space, Tag } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PublicityTag, TaskStatusTag } from '@/components/task/task-tags';
import { ELEMENT_KIND_LABELS } from '@/lib/constants';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Задача',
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

  const texts = task.elements.filter(
    (element) =>
      element.text !== null && TEXT_KINDS.includes(element.kind as (typeof TEXT_KINDS)[number]),
  );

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
          <Link href={`/tasks/${task.slug}/edit`}>
            <Button icon={<EditOutlined />}>Изменить</Button>
          </Link>
        ) : null}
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

      {texts.length === 0 ? (
        <Card>
          <Empty description="Содержимое задачи появится на этапе 4 (идея, промты, результаты)" />
        </Card>
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {texts.map((element) => (
            <Card key={element.id} title={ELEMENT_KIND_LABELS[element.kind]}>
              <div className="markdown-plain">{element.text}</div>
            </Card>
          ))}
        </Space>
      )}

      <Alert
        style={{ marginTop: 16 }}
        type="info"
        showIcon
        message="Ревизии, diff, файлы результатов и версии — этапы 4, 5 и 7."
      />
    </section>
  );
}
