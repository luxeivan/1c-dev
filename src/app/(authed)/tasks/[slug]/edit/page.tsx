import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { TaskForm } from '@/components/task/task-form';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Редактирование задачи',
};

type PageProps = { params: { slug: string } };

export default async function EditTaskPage({ params }: PageProps) {
  const caller = await createServerCaller();
  const me = await caller.auth.me();

  if (me === null) {
    redirect(`/login?callbackUrl=/tasks/${params.slug}/edit`);
  }

  let task: Awaited<ReturnType<typeof caller.task.bySlug>>;

  try {
    task = await caller.task.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  if (!task.canEdit) {
    redirect(`/tasks/${task.slug}`);
  }

  const [categories, tags] = await Promise.all([caller.category.list(), caller.tag.list()]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Link href={`/tasks/${task.slug}`}>
            <Button type="link" icon={<ArrowLeftOutlined />} style={{ paddingInline: 0 }}>
              К задаче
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
        message="Публичная задача видна гостям, если статус не «Черновик»."
      />

      <TaskForm
        mode="edit"
        initial={{
          slug: task.slug,
          title: task.title,
          status: task.status,
          isPublic: task.isPublic,
          categoryId: task.categoryId,
          tagIds: task.tags.map((tag) => tag.id),
        }}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))}
      />
    </section>
  );
}
